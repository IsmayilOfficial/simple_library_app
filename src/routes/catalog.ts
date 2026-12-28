import { Router, Request, Response, NextFunction } from 'express';
import {
  authors,
  books,
  bookInstances,
  genres,
  languages,
  users,
  HERO_IMAGE_PATH,
  LoanStatus,
  addDaysISO,
  createAuthor,
  updateAuthor,
  deleteAuthor,
  createBook,
  updateBook,
  deleteBook,
  createBookInstance,
  updateBookInstance,
  deleteBookInstance,
  borrowBookInstance,
  returnBookInstance,
  createUserAccount,
  toggleUserStaffRole,
  deleteUserAccount,
  formatAuthorName,
  getStatusDisplay,
  isOverdue,
  paginate,
} from '../data/store.js';

export const catalogRouter = Router();

function requireLogin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) {
    return res.redirect(`/accounts/login/?next=${encodeURIComponent(req.originalUrl)}`);
  }
  return next();
}

function requireLibrarian(req: Request, res: Response, next: NextFunction) {
  if (!req.session.user) {
    return res.redirect(`/accounts/login/?next=${encodeURIComponent(req.originalUrl)}`);
  }
  if (!req.session.user.can_mark_returned) {
    return res.status(403).render('catalog/error', {
      title: 'Permission Denied — Local Library',
      heading: 'Staff Access Required',
      message: 'This action is restricted to library staff accounts.',
    });
  }
  return next();
}

function enrichBook(bookId: number) {
  const book = books.get(bookId);
  if (!book) return null;
  const author = book.authorId ? authors.get(book.authorId) ?? null : null;
  const language = book.languageId ? languages.get(book.languageId) ?? null : null;
  const genreNames = book.genreIds
    .map((gid) => genres.get(gid)?.name)
    .filter((name): name is string => Boolean(name));
  const copies = Array.from(bookInstances.values()).filter((inst) => inst.bookId === book.id);
  const availableCopies = copies.filter((inst) => inst.status === 'a').length;

  return {
    ...book,
    author,
    authorName: formatAuthorName(author),
    languageName: language ? language.name : 'Unlisted',
    genreNames,
    genreDisplay: genreNames.join(', ') || 'General',
    totalCopies: copies.length,
    availableCopies,
  };
}

// Home / Editorial Showcase
catalogRouter.get('/', (req, res) => {
  const num_books = books.size;
  const num_instances = bookInstances.size;
  let num_instances_available = 0;
  let num_on_loan = 0;
  let num_overdue = 0;

  for (const inst of bookInstances.values()) {
    if (inst.status === 'a') num_instances_available++;
    if (inst.status === 'o') {
      num_on_loan++;
      if (isOverdue(inst.due_back)) num_overdue++;
    }
  }
  const num_authors = authors.size;

  const num_visits = req.session.num_visits ?? 0;
  req.session.num_visits = num_visits + 1;

  const featuredBooks = Array.from(books.keys())
    .slice(0, 5)
    .map((id) => enrichBook(id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  res.render('catalog/index', {
    title: 'Local Library — Curated Reading Room & Catalog',
    heroImage: HERO_IMAGE_PATH,
    num_books,
    num_instances,
    num_instances_available,
    num_on_loan,
    num_overdue,
    num_authors,
    num_visits,
    featuredBooks,
    genres: Array.from(genres.values()),
  });
});

// Book list with search, genre filter, status filter, and sorting
catalogRouter.get('/books/', (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const genreFilter = req.query.genre ? Number.parseInt(String(req.query.genre), 10) : null;
  const statusFilter = String(req.query.status ?? 'all').trim();
  const sortBy = String(req.query.sort ?? 'title').trim();

  let allBooks = Array.from(books.keys())
    .map((id) => enrichBook(id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  if (q) {
    allBooks = allBooks.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.authorName.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.summary.toLowerCase().includes(q),
    );
  }

  if (genreFilter && Number.isFinite(genreFilter)) {
    allBooks = allBooks.filter((b) => b.genreIds.includes(genreFilter));
  }

  if (statusFilter !== 'all') {
    allBooks = allBooks.filter((b) => {
      const copies = Array.from(bookInstances.values()).filter((inst) => inst.bookId === b.id);
      return copies.some((c) => c.status === statusFilter);
    });
  }

  if (sortBy === 'availability') {
    allBooks.sort((a, b) => b.availableCopies - a.availableCopies || a.title.localeCompare(b.title));
  } else {
    allBooks.sort((a, b) => a.title.localeCompare(b.title));
  }

  const paginated = paginate(allBooks, req.query.page, 12);
  res.render('catalog/book_list', {
    title: 'Catalog — Local Library',
    book_list: paginated.items,
    totalMatches: allBooks.length,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
    genres: Array.from(genres.values()),
    filters: {
      q: String(req.query.q ?? ''),
      genre: genreFilter ? String(genreFilter) : '',
      status: statusFilter,
      sort: sortBy,
    },
  });
});

// Book create (must be before /book/:pk)
catalogRouter.get('/book/create/', requireLibrarian, (_req, res) => {
  res.render('catalog/book_form', {
    title: 'Add Book — Local Library',
    isEdit: false,
    book: { title: '', authorId: null, summary: '', isbn: '', genreIds: [], languageId: null },
    authors: Array.from(authors.values()),
    genres: Array.from(genres.values()),
    languages: Array.from(languages.values()),
    errors: [],
  });
});

catalogRouter.post('/book/create/', requireLibrarian, (req, res) => {
  const title = String(req.body.title ?? '').trim();
  const authorId = req.body.author ? Number.parseInt(String(req.body.author), 10) : null;
  const summary = String(req.body.summary ?? '').trim();
  const isbn = String(req.body.isbn ?? '').trim();
  const languageId = req.body.language ? Number.parseInt(String(req.body.language), 10) : null;
  const rawGenre = req.body.genre;
  const genreIds = Array.isArray(rawGenre)
    ? rawGenre.map((g) => Number.parseInt(String(g), 10)).filter(Number.isFinite)
    : rawGenre
      ? [Number.parseInt(String(rawGenre), 10)].filter(Number.isFinite)
      : [];
  const initialImprint = String(req.body.initial_imprint ?? '').trim();

  const errors: string[] = [];
  if (!title) errors.push('Title is required.');
  if (!summary) errors.push('Summary is required.');
  if (!isbn) errors.push('ISBN is required.');

  if (errors.length > 0) {
    return res.render('catalog/book_form', {
      title: 'Add Book — Local Library',
      isEdit: false,
      book: { title, authorId, summary, isbn, genreIds, languageId },
      authors: Array.from(authors.values()),
      genres: Array.from(genres.values()),
      languages: Array.from(languages.values()),
      errors,
    });
  }

  const created = createBook({ title, authorId, summary, isbn, genreIds, languageId, coverImage: null });
  if (initialImprint) {
    createBookInstance({
      bookId: created.id,
      imprint: initialImprint,
      due_back: null,
      borrower: null,
      status: 'a',
    });
  }

  req.session.flash = { type: 'success', text: `Added "${created.title}" to the catalog.` };
  return res.redirect(`/catalog/book/${created.id}`);
});

// Book detail
catalogRouter.get('/book/:pk', (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const enriched = enrichBook(id);
  if (!enriched) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'The requested catalog entry could not be found.',
    });
  }

  const copies = Array.from(bookInstances.values())
    .filter((inst) => inst.bookId === enriched.id)
    .map((inst) => ({
      ...inst,
      statusDisplay: getStatusDisplay(inst.status),
      is_overdue: isOverdue(inst.due_back),
    }));

  return res.render('catalog/book_detail', {
    title: `${enriched.title} — Local Library`,
    book: {
      ...enriched,
      copies,
    },
  });
});

// Book update
catalogRouter.get('/book/:pk/update/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const book = books.get(id);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'The requested book could not be found.',
    });
  }

  return res.render('catalog/book_form', {
    title: `Edit ${book.title} — Local Library`,
    isEdit: true,
    book,
    authors: Array.from(authors.values()),
    genres: Array.from(genres.values()),
    languages: Array.from(languages.values()),
    errors: [],
  });
});

catalogRouter.post('/book/:pk/update/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const existing = books.get(id);
  if (!existing) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'The requested book could not be found.',
    });
  }

  const title = String(req.body.title ?? '').trim();
  const authorId = req.body.author ? Number.parseInt(String(req.body.author), 10) : null;
  const summary = String(req.body.summary ?? '').trim();
  const isbn = String(req.body.isbn ?? '').trim();
  const languageId = req.body.language ? Number.parseInt(String(req.body.language), 10) : null;
  const rawGenre = req.body.genre;
  const genreIds = Array.isArray(rawGenre)
    ? rawGenre.map((g) => Number.parseInt(String(g), 10)).filter(Number.isFinite)
    : rawGenre
      ? [Number.parseInt(String(rawGenre), 10)].filter(Number.isFinite)
      : [];

  const errors: string[] = [];
  if (!title) errors.push('Title is required.');
  if (!summary) errors.push('Summary is required.');
  if (!isbn) errors.push('ISBN is required.');

  if (errors.length > 0) {
    return res.render('catalog/book_form', {
      title: `Edit ${existing.title} — Local Library`,
      isEdit: true,
      book: { id, title, authorId, summary, isbn, genreIds, languageId },
      authors: Array.from(authors.values()),
      genres: Array.from(genres.values()),
      languages: Array.from(languages.values()),
      errors,
    });
  }

  updateBook(id, { title, authorId, summary, isbn, genreIds, languageId });
  req.session.flash = { type: 'success', text: `Updated "${title}".` };
  return res.redirect(`/catalog/book/${id}`);
});

// Book delete
catalogRouter.get('/book/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const book = books.get(id);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'The requested book could not be found.',
    });
  }
  const copyCount = Array.from(bookInstances.values()).filter((c) => c.bookId === id).length;
  return res.render('catalog/book_confirm_delete', {
    title: `Delete ${book.title} — Local Library`,
    book,
    copyCount,
  });
});

catalogRouter.post('/book/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const book = books.get(id);
  deleteBook(id);
  req.session.flash = { type: 'success', text: `Removed "${book?.title ?? 'book'}" from the catalog.` };
  return res.redirect('/catalog/books/');
});

// Copy management: Borrow, Return, Add, Edit, Delete
catalogRouter.post('/copy/:pk/borrow/', (req, res) => {
  const copyId = String(req.params.pk);
  const inst = bookInstances.get(copyId);
  const fallbackUrl = inst?.bookId ? `/catalog/book/${inst.bookId}` : '/catalog/books/';

  if (!req.session.user) {
    return res.redirect(`/accounts/login/?next=${encodeURIComponent(fallbackUrl)}`);
  }

  const result = borrowBookInstance(copyId, req.session.user.username);
  req.session.flash = result.ok
    ? { type: 'success', text: `Copy borrowed. Due back on ${result.instance?.due_back}.` }
    : { type: 'error', text: result.error ?? 'Could not borrow copy.' };

  const nextUrl = typeof req.body.next === 'string' && req.body.next.startsWith('/') ? req.body.next : fallbackUrl;
  return res.redirect(nextUrl);
});

catalogRouter.post('/copy/:pk/return/', requireLogin, (req, res) => {
  const copyId = String(req.params.pk);
  const inst = bookInstances.get(copyId);
  if (!inst) {
    req.session.flash = { type: 'error', text: 'Book copy not found.' };
    return res.redirect('/catalog/books/');
  }

  const currentUser = req.session.user!;
  if (!currentUser.can_mark_returned && inst.borrower !== currentUser.username) {
    return res.status(403).render('catalog/error', {
      title: 'Permission Denied — Local Library',
      heading: 'Cannot Return Copy',
      message: 'You can only return books checked out to your account.',
    });
  }

  const bookTitle = inst.bookId ? books.get(inst.bookId)?.title : 'Book';
  returnBookInstance(copyId);
  req.session.flash = { type: 'success', text: `Returned "${bookTitle}". Copy is now available.` };

  const fallbackUrl = inst.bookId ? `/catalog/book/${inst.bookId}` : '/catalog/mybooks/';
  const nextUrl = typeof req.body.next === 'string' && req.body.next.startsWith('/') ? req.body.next : fallbackUrl;
  return res.redirect(nextUrl);
});

catalogRouter.get('/book/:bookId/copy/create/', requireLibrarian, (req, res) => {
  const bookId = Number.parseInt(String(req.params.bookId), 10);
  const book = books.get(bookId);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'Cannot add a copy to a missing book.',
    });
  }

  return res.render('catalog/copy_form', {
    title: `Add Copy — ${book.title}`,
    isEdit: false,
    book,
    copy: { imprint: '', status: 'a', due_back: '', borrower: '' },
    members: Array.from(users.values()),
    errors: [],
  });
});

catalogRouter.post('/book/:bookId/copy/create/', requireLibrarian, (req, res) => {
  const bookId = Number.parseInt(String(req.params.bookId), 10);
  const book = books.get(bookId);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'Cannot add a copy to a missing book.',
    });
  }

  const imprint = String(req.body.imprint ?? '').trim();
  const status = (['a', 'o', 'r', 'd'].includes(String(req.body.status)) ? String(req.body.status) : 'a') as LoanStatus;
  const borrower = String(req.body.borrower ?? '').trim() || null;
  let due_back = String(req.body.due_back ?? '').trim() || null;

  if (status === 'a') {
    due_back = null;
  } else if (status === 'o' && !due_back) {
    due_back = addDaysISO(14);
  }

  const errors: string[] = [];
  if (!imprint) errors.push('Imprint / edition details are required.');

  if (errors.length > 0) {
    return res.render('catalog/copy_form', {
      title: `Add Copy — ${book.title}`,
      isEdit: false,
      book,
      copy: { imprint, status, due_back: due_back ?? '', borrower: borrower ?? '' },
      members: Array.from(users.values()),
      errors,
    });
  }

  createBookInstance({
    bookId,
    imprint,
    status,
    borrower: status === 'o' ? borrower : null,
    due_back,
  });

  req.session.flash = { type: 'success', text: `Added new copy (${imprint}) to "${book.title}".` };
  return res.redirect(`/catalog/book/${bookId}`);
});

catalogRouter.get('/copy/:pk/update/', requireLibrarian, (req, res) => {
  const copyId = String(req.params.pk);
  const copy = bookInstances.get(copyId);
  if (!copy || !copy.bookId) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Copy Not Found',
      message: 'The requested book copy could not be found.',
    });
  }
  const book = books.get(copy.bookId);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Book Not Found',
      message: 'Parent book not found.',
    });
  }

  return res.render('catalog/copy_form', {
    title: `Manage Copy — ${book.title}`,
    isEdit: true,
    book,
    copy,
    members: Array.from(users.values()),
    errors: [],
  });
});

catalogRouter.post('/copy/:pk/update/', requireLibrarian, (req, res) => {
  const copyId = String(req.params.pk);
  const existing = bookInstances.get(copyId);
  if (!existing || !existing.bookId) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Copy Not Found',
      message: 'The requested book copy could not be found.',
    });
  }
  const book = books.get(existing.bookId)!;

  const imprint = String(req.body.imprint ?? '').trim();
  const status = (['a', 'o', 'r', 'd'].includes(String(req.body.status)) ? String(req.body.status) : 'a') as LoanStatus;
  const borrower = status === 'o' ? String(req.body.borrower ?? '').trim() || null : null;
  let due_back = status === 'a' ? null : String(req.body.due_back ?? '').trim() || null;
  if (status === 'o' && !due_back) due_back = addDaysISO(14);

  const errors: string[] = [];
  if (!imprint) errors.push('Imprint / edition details are required.');

  if (errors.length > 0) {
    return res.render('catalog/copy_form', {
      title: `Manage Copy — ${book.title}`,
      isEdit: true,
      book,
      copy: { id: copyId, imprint, status, due_back: due_back ?? '', borrower: borrower ?? '' },
      members: Array.from(users.values()),
      errors,
    });
  }

  updateBookInstance(copyId, {
    bookId: existing.bookId,
    imprint,
    status,
    borrower,
    due_back,
  });

  req.session.flash = { type: 'success', text: `Updated copy (${imprint}).` };
  return res.redirect(`/catalog/book/${existing.bookId}`);
});

catalogRouter.post('/copy/:pk/delete/', requireLibrarian, (req, res) => {
  const copyId = String(req.params.pk);
  const existing = bookInstances.get(copyId);
  const bookId = existing?.bookId;
  deleteBookInstance(copyId);
  req.session.flash = { type: 'success', text: 'Removed copy from inventory.' };
  return res.redirect(bookId ? `/catalog/book/${bookId}` : '/catalog/books/');
});

// Author list with search
catalogRouter.get('/authors/', (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  let sortedAuthors = Array.from(authors.values())
    .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name))
    .map((author) => {
      const authorBooks = Array.from(books.values()).filter((b) => b.authorId === author.id);
      return {
        ...author,
        fullName: formatAuthorName(author),
        bookCount: authorBooks.length,
      };
    });

  if (q) {
    sortedAuthors = sortedAuthors.filter(
      (a) =>
        a.first_name.toLowerCase().includes(q) ||
        a.last_name.toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q),
    );
  }

  const paginated = paginate(sortedAuthors, req.query.page, 12);
  res.render('catalog/author_list', {
    title: 'Authors — Local Library',
    author_list: paginated.items,
    totalMatches: sortedAuthors.length,
    q: String(req.query.q ?? ''),
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// Author create (must be before /author/:pk)
catalogRouter.get('/author/create/', requireLibrarian, (_req, res) => {
  res.render('catalog/author_form', {
    title: 'Add Author — Local Library',
    isEdit: false,
    author: { first_name: '', last_name: '', date_of_birth: '', date_of_death: '' },
    errors: [],
  });
});

catalogRouter.post('/author/create/', requireLibrarian, (req, res) => {
  const first_name = String(req.body.first_name ?? '').trim();
  const last_name = String(req.body.last_name ?? '').trim();
  const date_of_birth = String(req.body.date_of_birth ?? '').trim() || null;
  const date_of_death = String(req.body.date_of_death ?? '').trim() || null;

  const errors: string[] = [];
  if (!first_name) errors.push('First name is required.');
  if (!last_name) errors.push('Last name is required.');

  if (errors.length > 0) {
    return res.render('catalog/author_form', {
      title: 'Add Author — Local Library',
      isEdit: false,
      author: { first_name, last_name, date_of_birth: date_of_birth ?? '', date_of_death: date_of_death ?? '' },
      errors,
    });
  }

  const created = createAuthor({ first_name, last_name, date_of_birth, date_of_death });
  req.session.flash = { type: 'success', text: `Added author ${formatAuthorName(created)}.` };
  return res.redirect(`/catalog/author/${created.id}`);
});

// Author detail
catalogRouter.get('/author/:pk', (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const author = authors.get(id);
  if (!author) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Author Not Found',
      message: 'The requested author profile could not be found.',
    });
  }

  const authorBooks = Array.from(books.values())
    .filter((b) => b.authorId === author.id)
    .map((b) => {
      const copies = Array.from(bookInstances.values()).filter((inst) => inst.bookId === b.id);
      return {
        ...b,
        instanceCount: copies.length,
        availableCount: copies.filter((c) => c.status === 'a').length,
      };
    });

  return res.render('catalog/author_detail', {
    title: `${formatAuthorName(author)} — Local Library`,
    author: {
      ...author,
      fullName: formatAuthorName(author),
      books: authorBooks,
    },
  });
});

// Author update
catalogRouter.get('/author/:pk/update/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const author = authors.get(id);
  if (!author) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Author Not Found',
      message: 'The requested author could not be found.',
    });
  }

  return res.render('catalog/author_form', {
    title: `Edit ${formatAuthorName(author)} — Local Library`,
    isEdit: true,
    author,
    errors: [],
  });
});

catalogRouter.post('/author/:pk/update/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const existing = authors.get(id);
  if (!existing) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Author Not Found',
      message: 'The requested author could not be found.',
    });
  }

  const first_name = String(req.body.first_name ?? '').trim();
  const last_name = String(req.body.last_name ?? '').trim();
  const date_of_birth = String(req.body.date_of_birth ?? '').trim() || null;
  const date_of_death = String(req.body.date_of_death ?? '').trim() || null;

  const errors: string[] = [];
  if (!first_name) errors.push('First name is required.');
  if (!last_name) errors.push('Last name is required.');

  if (errors.length > 0) {
    return res.render('catalog/author_form', {
      title: `Edit ${formatAuthorName(existing)} — Local Library`,
      isEdit: true,
      author: { id, first_name, last_name, date_of_birth: date_of_birth ?? '', date_of_death: date_of_death ?? '' },
      errors,
    });
  }

  updateAuthor(id, { first_name, last_name, date_of_birth, date_of_death });
  req.session.flash = { type: 'success', text: `Updated author ${last_name}, ${first_name}.` };
  return res.redirect(`/catalog/author/${id}`);
});

// Author delete
catalogRouter.get('/author/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const author = authors.get(id);
  if (!author) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Author Not Found',
      message: 'The requested author could not be found.',
    });
  }

  const bookCount = Array.from(books.values()).filter((b) => b.authorId === id).length;
  return res.render('catalog/author_confirm_delete', {
    title: `Delete ${formatAuthorName(author)} — Local Library`,
    author: { ...author, fullName: formatAuthorName(author) },
    bookCount,
  });
});

catalogRouter.post('/author/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const author = authors.get(id);
  deleteAuthor(id);
  req.session.flash = { type: 'success', text: `Removed author ${formatAuthorName(author)}.` };
  return res.redirect('/catalog/authors/');
});

// My borrowed books (logged-in user)
catalogRouter.get('/mybooks/', requireLogin, (req, res) => {
  const username = req.session.user!.username;
  const list = Array.from(bookInstances.values())
    .filter((inst) => inst.borrower === username && inst.status === 'o')
    .sort((a, b) => (a.due_back ?? '').localeCompare(b.due_back ?? ''))
    .map((inst) => {
      const book = inst.bookId ? books.get(inst.bookId) ?? null : null;
      const author = book?.authorId ? authors.get(book.authorId) ?? null : null;
      return {
        ...inst,
        book,
        authorName: formatAuthorName(author),
        is_overdue: isOverdue(inst.due_back),
      };
    });

  const paginated = paginate(list, req.query.page, 10);
  res.render('catalog/bookinstance_list_borrowed_user', {
    title: 'My Loans — Local Library',
    bookinstance_list: paginated.items,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// All borrowed books (librarian circulation desk)
catalogRouter.get('/borrowed/', requireLibrarian, (req, res) => {
  const overdueOnly = String(req.query.overdue ?? '') === '1';
  let list = Array.from(bookInstances.values())
    .filter((inst) => inst.status === 'o')
    .sort((a, b) => (a.due_back ?? '').localeCompare(b.due_back ?? ''))
    .map((inst) => {
      const book = inst.bookId ? books.get(inst.bookId) ?? null : null;
      const borrowerAccount = inst.borrower ? users.get(inst.borrower) ?? null : null;
      return {
        ...inst,
        book,
        borrowerDisplay: borrowerAccount ? `${borrowerAccount.fullName} (@${borrowerAccount.username})` : inst.borrower,
        is_overdue: isOverdue(inst.due_back),
      };
    });

  if (overdueOnly) {
    list = list.filter((item) => item.is_overdue);
  }

  const paginated = paginate(list, req.query.page, 12);
  res.render('catalog/bookinstance_list_borrowed_all', {
    title: 'Circulation Desk — Local Library',
    bookinstance_list: paginated.items,
    overdueOnly,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// Renew book (librarian)
catalogRouter.get('/book/:pk/renew/', requireLibrarian, (req, res) => {
  const inst = bookInstances.get(String(req.params.pk));
  if (!inst) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Copy Not Found',
      message: 'The requested book copy could not be found.',
    });
  }

  const book = inst.bookId ? books.get(inst.bookId) ?? null : null;
  const proposedRenewalDate = addDaysISO(21);

  return res.render('catalog/book_renew_librarian', {
    title: 'Renew Loan — Local Library',
    book_instance: {
      ...inst,
      book,
      is_overdue: isOverdue(inst.due_back),
    },
    renewal_date: proposedRenewalDate,
    error: null,
  });
});

catalogRouter.post('/book/:pk/renew/', requireLibrarian, (req, res) => {
  const inst = bookInstances.get(String(req.params.pk));
  if (!inst) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found — Local Library',
      heading: 'Copy Not Found',
      message: 'The requested book copy could not be found.',
    });
  }

  const book = inst.bookId ? books.get(inst.bookId) ?? null : null;
  const rawDate = String(req.body.renewal_date ?? '').trim();

  let error: string | null = null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    error = 'Enter a valid date.';
  } else {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const maxDate = new Date(today);
    maxDate.setUTCDate(maxDate.getUTCDate() + 28);
    const parsed = new Date(`${rawDate}T00:00:00.000Z`);

    if (Number.isNaN(parsed.getTime())) {
      error = 'Enter a valid date.';
    } else if (parsed < today) {
      error = 'Invalid date - renewal in past';
    } else if (parsed > maxDate) {
      error = 'Invalid date - renewal more than 4 weeks ahead';
    }
  }

  if (error) {
    return res.render('catalog/book_renew_librarian', {
      title: 'Renew Loan — Local Library',
      book_instance: {
        ...inst,
        book,
        is_overdue: isOverdue(inst.due_back),
      },
      renewal_date: rawDate,
      error,
    });
  }

  inst.due_back = rawDate;
  req.session.flash = { type: 'success', text: `Loan renewed until ${rawDate}.` };
  return res.redirect('/catalog/borrowed/');
});

// Member Accounts Directory & Management (Librarian)
catalogRouter.get('/members/', requireLibrarian, (_req, res) => {
  const memberList = Array.from(users.values()).map((u) => {
    const loans = Array.from(bookInstances.values()).filter((inst) => inst.borrower === u.username && inst.status === 'o');
    const overdueCount = loans.filter((inst) => isOverdue(inst.due_back)).length;
    return {
      username: u.username,
      fullName: u.fullName,
      email: u.email,
      is_staff: u.is_staff,
      createdAt: u.createdAt,
      activeLoans: loans.length,
      overdueCount,
    };
  });

  res.render('catalog/members', {
    title: 'Member Accounts — Local Library',
    members: memberList,
    formError: null,
  });
});

catalogRouter.post('/members/create/', requireLibrarian, (req, res) => {
  const username = String(req.body.username ?? '').trim();
  const fullName = String(req.body.fullName ?? '').trim();
  const email = String(req.body.email ?? '').trim();
  const password = String(req.body.password ?? '');
  const isStaff = String(req.body.role ?? 'member') === 'staff';

  if (!fullName || !email || password.length < 4) {
    req.session.flash = {
      type: 'error',
      text: 'Full name, valid email, and a password of at least 4 characters are required.',
    };
    return res.redirect('/catalog/members/');
  }

  const created = createUserAccount({
    username,
    fullName,
    email,
    password,
    is_staff: isStaff,
    can_mark_returned: isStaff,
  });

  req.session.flash = created.ok
    ? { type: 'success', text: `Created ${isStaff ? 'staff' : 'member'} account for ${created.user?.fullName}.` }
    : { type: 'error', text: created.error ?? 'Failed to create member.' };

  return res.redirect('/catalog/members/');
});

catalogRouter.post('/members/:username/toggle-role/', requireLibrarian, (req, res) => {
  const username = String(req.params.username);
  if (username === req.session.user!.username) {
    req.session.flash = { type: 'error', text: 'You cannot change your own active staff permissions.' };
    return res.redirect('/catalog/members/');
  }

  const updated = toggleUserStaffRole(username);
  req.session.flash = updated
    ? { type: 'success', text: `Updated ${updated.fullName} to ${updated.is_staff ? 'Librarian' : 'Member'}.` }
    : { type: 'error', text: 'Member not found.' };

  return res.redirect('/catalog/members/');
});

catalogRouter.post('/members/:username/delete/', requireLibrarian, (req, res) => {
  const username = String(req.params.username);
  if (username === req.session.user!.username) {
    req.session.flash = { type: 'error', text: 'You cannot delete the currently signed-in account.' };
    return res.redirect('/catalog/members/');
  }

  const deleted = deleteUserAccount(username);
  req.session.flash = deleted
    ? { type: 'success', text: `Removed member @${username} and returned any open loans.` }
    : { type: 'error', text: 'Member not found.' };

  return res.redirect('/catalog/members/');
});
