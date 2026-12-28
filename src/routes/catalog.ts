import { Router, Request, Response, NextFunction } from 'express';
import {
  authors,
  books,
  bookInstances,
  genres,
  languages,
  createAuthor,
  updateAuthor,
  deleteAuthor,
  createBook,
  updateBook,
  deleteBook,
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
      title: 'Permission Denied',
      heading: '403 Forbidden',
      message: 'You do not have permission (catalog.can_mark_returned) to access this page.',
    });
  }
  return next();
}

function addDaysISO(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Home page
catalogRouter.get('/', (req, res) => {
  const num_books = books.size;
  const num_instances = bookInstances.size;
  let num_instances_available = 0;
  for (const inst of bookInstances.values()) {
    if (inst.status === 'a') num_instances_available++;
  }
  const num_authors = authors.size;

  const num_visits = req.session.num_visits ?? 0;
  req.session.num_visits = num_visits + 1;

  res.render('catalog/index', {
    title: 'Local Library',
    num_books,
    num_instances,
    num_instances_available,
    num_authors,
    num_visits,
  });
});

// Book list
catalogRouter.get('/books/', (req, res) => {
  const allBooks = Array.from(books.values()).map((b) => ({
    ...b,
    authorName: formatAuthorName(b.authorId ? authors.get(b.authorId) : null),
  }));

  const paginated = paginate(allBooks, req.query.page, 10);
  res.render('catalog/book_list', {
    title: 'Local Library',
    book_list: paginated.items,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// Book create (must be before /book/:pk)
catalogRouter.get('/book/create/', requireLibrarian, (_req, res) => {
  res.render('catalog/book_form', {
    title: 'Local Library',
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

  const errors: string[] = [];
  if (!title) errors.push('Title is required.');
  if (!summary) errors.push('Summary is required.');
  if (!isbn) errors.push('ISBN is required.');

  if (errors.length > 0) {
    return res.render('catalog/book_form', {
      title: 'Local Library',
      book: { title, authorId, summary, isbn, genreIds, languageId },
      authors: Array.from(authors.values()),
      genres: Array.from(genres.values()),
      languages: Array.from(languages.values()),
      errors,
    });
  }

  const created = createBook({ title, authorId, summary, isbn, genreIds, languageId });
  return res.redirect(`/catalog/book/${created.id}`);
});

// Book detail
catalogRouter.get('/book/:pk', (req, res) => {
  const id = Number.parseInt(req.params.pk, 10);
  const book = books.get(id);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Book not found.',
    });
  }

  const author = book.authorId ? authors.get(book.authorId) ?? null : null;
  const language = book.languageId ? languages.get(book.languageId) ?? null : null;
  const genreNames = book.genreIds
    .map((gid) => genres.get(gid)?.name)
    .filter((name): name is string => Boolean(name));

  const copies = Array.from(bookInstances.values())
    .filter((inst) => inst.bookId === book.id)
    .map((inst) => ({
      ...inst,
      statusDisplay: getStatusDisplay(inst.status),
    }));

  return res.render('catalog/book_detail', {
    title: 'Local Library',
    book: {
      ...book,
      author,
      authorName: formatAuthorName(author),
      languageName: language ? language.name : 'None',
      genreDisplay: genreNames.join(', '),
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
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Book not found.',
    });
  }

  return res.render('catalog/book_form', {
    title: 'Local Library',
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
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Book not found.',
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
      title: 'Local Library',
      book: { id, title, authorId, summary, isbn, genreIds, languageId },
      authors: Array.from(authors.values()),
      genres: Array.from(genres.values()),
      languages: Array.from(languages.values()),
      errors,
    });
  }

  updateBook(id, { title, authorId, summary, isbn, genreIds, languageId });
  return res.redirect(`/catalog/book/${id}`);
});

// Book delete
catalogRouter.get('/book/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const book = books.get(id);
  if (!book) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Book not found.',
    });
  }
  return res.render('catalog/book_confirm_delete', {
    title: 'Local Library',
    book,
  });
});

catalogRouter.post('/book/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  deleteBook(id);
  return res.redirect('/catalog/books/');
});

// Author list
catalogRouter.get('/authors/', (req, res) => {
  const sortedAuthors = Array.from(authors.values())
    .sort((a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name))
    .map((author) => ({
      ...author,
      fullName: formatAuthorName(author),
    }));

  const paginated = paginate(sortedAuthors, req.query.page, 10);
  res.render('catalog/author_list', {
    title: 'Local Library',
    author_list: paginated.items,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// Author create (must be before /author/:pk)
catalogRouter.get('/author/create/', requireLibrarian, (_req, res) => {
  res.render('catalog/author_form', {
    title: 'Local Library',
    author: { first_name: '', last_name: '', date_of_birth: '', date_of_death: '2018-05-01' },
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
      title: 'Local Library',
      author: { first_name, last_name, date_of_birth: date_of_birth ?? '', date_of_death: date_of_death ?? '' },
      errors,
    });
  }

  const created = createAuthor({ first_name, last_name, date_of_birth, date_of_death });
  return res.redirect(`/catalog/author/${created.id}`);
});

// Author detail
catalogRouter.get('/author/:pk', (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const author = authors.get(id);
  if (!author) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Author not found.',
    });
  }

  const authorBooks = Array.from(books.values())
    .filter((b) => b.authorId === author.id)
    .map((b) => ({
      ...b,
      instanceCount: Array.from(bookInstances.values()).filter((inst) => inst.bookId === b.id).length,
    }));

  return res.render('catalog/author_detail', {
    title: 'Local Library',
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
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Author not found.',
    });
  }

  return res.render('catalog/author_form', {
    title: 'Local Library',
    author,
    errors: [],
  });
});

catalogRouter.post('/author/:pk/update/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const existing = authors.get(id);
  if (!existing) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Author not found.',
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
      title: 'Local Library',
      author: { id, first_name, last_name, date_of_birth: date_of_birth ?? '', date_of_death: date_of_death ?? '' },
      errors,
    });
  }

  updateAuthor(id, { first_name, last_name, date_of_birth, date_of_death });
  return res.redirect(`/catalog/author/${id}`);
});

// Author delete
catalogRouter.get('/author/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  const author = authors.get(id);
  if (!author) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Author not found.',
    });
  }

  return res.render('catalog/author_confirm_delete', {
    title: 'Local Library',
    author: { ...author, fullName: formatAuthorName(author) },
  });
});

catalogRouter.post('/author/:pk/delete/', requireLibrarian, (req, res) => {
  const id = Number.parseInt(String(req.params.pk), 10);
  deleteAuthor(id);
  return res.redirect('/catalog/authors/');
});

// My borrowed books (logged-in user)
catalogRouter.get('/mybooks/', requireLogin, (req, res) => {
  const username = req.session.user!.username;
  const list = Array.from(bookInstances.values())
    .filter((inst) => inst.borrower === username && inst.status === 'o')
    .sort((a, b) => (a.due_back ?? '').localeCompare(b.due_back ?? ''))
    .map((inst) => ({
      ...inst,
      book: inst.bookId ? books.get(inst.bookId) ?? null : null,
      is_overdue: isOverdue(inst.due_back),
    }));

  const paginated = paginate(list, req.query.page, 10);
  res.render('catalog/bookinstance_list_borrowed_user', {
    title: 'Local Library',
    bookinstance_list: paginated.items,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// All borrowed books (librarian)
catalogRouter.get('/borrowed/', requireLibrarian, (req, res) => {
  const list = Array.from(bookInstances.values())
    .filter((inst) => inst.status === 'o')
    .sort((a, b) => (a.due_back ?? '').localeCompare(b.due_back ?? ''))
    .map((inst) => ({
      ...inst,
      book: inst.bookId ? books.get(inst.bookId) ?? null : null,
      is_overdue: isOverdue(inst.due_back),
    }));

  const paginated = paginate(list, req.query.page, 10);
  res.render('catalog/bookinstance_list_borrowed_all', {
    title: 'Local Library',
    bookinstance_list: paginated.items,
    is_paginated: paginated.is_paginated,
    page_obj: paginated.page_obj,
  });
});

// Renew book (librarian)
catalogRouter.get('/book/:pk/renew/', requireLibrarian, (req, res) => {
  const inst = bookInstances.get(String(req.params.pk));
  if (!inst) {
    return res.status(404).render('catalog/error', {
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Book copy not found.',
    });
  }

  const book = inst.bookId ? books.get(inst.bookId) ?? null : null;
  const proposedRenewalDate = addDaysISO(21);

  return res.render('catalog/book_renew_librarian', {
    title: 'Local Library',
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
      title: 'Not Found',
      heading: '404 Not Found',
      message: 'Book copy not found.',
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
      title: 'Local Library',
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
  return res.redirect('/catalog/borrowed/');
});
