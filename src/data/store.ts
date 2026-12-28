import crypto from 'node:crypto';

export type LoanStatus = 'd' | 'o' | 'a' | 'r';

export interface Genre {
  id: number;
  name: string;
}

export interface Language {
  id: number;
  name: string;
}

export interface Author {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  date_of_death: string | null;
}

export interface Book {
  id: number;
  title: string;
  authorId: number | null;
  summary: string;
  isbn: string;
  genreIds: number[];
  languageId: number | null;
}

export interface BookInstance {
  id: string;
  bookId: number | null;
  imprint: string;
  due_back: string | null;
  borrower: string | null;
  status: LoanStatus;
}

export interface UserAccount {
  username: string;
  password: string;
  email: string;
  is_staff: boolean;
  can_mark_returned: boolean;
}

const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  d: 'Maintenance',
  o: 'On loan',
  a: 'Available',
  r: 'Reserved',
};

function addDaysISO(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isOverdue(dueBack: string | null): boolean {
  if (!dueBack) return false;
  return todayISO() > dueBack;
}

export function getStatusDisplay(status: LoanStatus): string {
  return LOAN_STATUS_LABELS[status] ?? 'Unknown';
}

export function formatAuthorName(author: Author | null | undefined): string {
  if (!author) return 'Unknown Author';
  return `${author.last_name}, ${author.first_name}`;
}

// In-memory data stores (replaces Django ORM + SQLite/Postgres)
export const genres = new Map<number, Genre>([
  [1, { id: 1, name: 'Science Fiction' }],
  [2, { id: 2, name: 'Fantasy' }],
  [3, { id: 3, name: 'Classic Literature' }],
  [4, { id: 4, name: 'Mystery' }],
  [5, { id: 5, name: 'Non-fiction' }],
]);

export const languages = new Map<number, Language>([
  [1, { id: 1, name: 'English' }],
  [2, { id: 2, name: 'French' }],
  [3, { id: 3, name: 'Japanese' }],
  [4, { id: 4, name: 'Spanish' }],
]);

export const authors = new Map<number, Author>([
  [1, { id: 1, first_name: 'Patrick', last_name: 'Rothfuss', date_of_birth: '1973-06-06', date_of_death: null }],
  [2, { id: 2, first_name: 'Isaac', last_name: 'Asimov', date_of_birth: '1920-01-02', date_of_death: '1992-04-06' }],
  [3, { id: 3, first_name: 'Agatha', last_name: 'Christie', date_of_birth: '1890-09-15', date_of_death: '1976-01-12' }],
  [4, { id: 4, first_name: 'Ursula K.', last_name: 'Le Guin', date_of_birth: '1929-10-21', date_of_death: '2018-01-22' }],
  [5, { id: 5, first_name: 'Haruki', last_name: 'Murakami', date_of_birth: '1949-01-12', date_of_death: null }],
]);

export const books = new Map<number, Book>([
  [
    1,
    {
      id: 1,
      title: 'The Name of the Wind',
      authorId: 1,
      summary:
        'Told in Kvothe\'s own voice, this is the tale of the magically gifted young man who grows to be the most notorious wizard his world has ever seen.',
      isbn: '9780756404741',
      genreIds: [2],
      languageId: 1,
    },
  ],
  [
    2,
    {
      id: 2,
      title: 'Foundation',
      authorId: 2,
      summary:
        'For twelve thousand years the Galactic Empire has ruled supreme. Now it is dying, and only psychohistorian Hari Seldon can foresee the dark ages ahead.',
      isbn: '9780553293357',
      genreIds: [1],
      languageId: 1,
    },
  ],
  [
    3,
    {
      id: 3,
      title: 'Murder on the Orient Express',
      authorId: 3,
      summary:
        'Just after midnight, a snowdrift stops the Orient Express in its tracks. By morning, an American tycoon lies dead in his locked compartment.',
      isbn: '9780062693662',
      genreIds: [4, 3],
      languageId: 1,
    },
  ],
  [
    4,
    {
      id: 4,
      title: 'A Wizard of Earthsea',
      authorId: 4,
      summary:
        'Ged, the greatest sorcerer in all Earthsea, was called Sparrowhawk in his reckless youth as he sought to master the ancient Art.',
      isbn: '9780547773742',
      genreIds: [2, 3],
      languageId: 1,
    },
  ],
  [
    5,
    {
      id: 5,
      title: 'Kafka on the Shore',
      authorId: 5,
      summary:
        'Powered by two remarkable characters—a teenage boy fleeing an Oedipal prophecy and an aging simpleton who talks to cats.',
      isbn: '9781400079278',
      genreIds: [2, 3],
      languageId: 3,
    },
  ],
]);

export const bookInstances = new Map<string, BookInstance>([
  [
    'a1b2c3d4-1111-4000-8000-000000000001',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000001',
      bookId: 1,
      imprint: 'DAW Books, 2007',
      due_back: null,
      borrower: null,
      status: 'a',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000002',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000002',
      bookId: 1,
      imprint: 'Gollancz Hardcover, 2008',
      due_back: addDaysISO(12),
      borrower: 'reader',
      status: 'o',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000003',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000003',
      bookId: 2,
      imprint: 'Bantam Spectra, 1991',
      due_back: addDaysISO(-3),
      borrower: 'reader',
      status: 'o',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000004',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000004',
      bookId: 2,
      imprint: 'Del Rey Trade Paperback, 2004',
      due_back: null,
      borrower: null,
      status: 'a',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000005',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000005',
      bookId: 3,
      imprint: 'William Morrow Paperbacks, 2017',
      due_back: addDaysISO(7),
      borrower: 'librarian',
      status: 'o',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000006',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000006',
      bookId: 4,
      imprint: 'HMH Books, 2012',
      due_back: null,
      borrower: null,
      status: 'a',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000007',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000007',
      bookId: 5,
      imprint: 'Vintage International, 2006',
      due_back: addDaysISO(5),
      borrower: null,
      status: 'd',
    },
  ],
  [
    'a1b2c3d4-1111-4000-8000-000000000008',
    {
      id: 'a1b2c3d4-1111-4000-8000-000000000008',
      bookId: 4,
      imprint: 'Puffin Modern Classics, 2004',
      due_back: addDaysISO(14),
      borrower: null,
      status: 'r',
    },
  ],
]);

export const users = new Map<string, UserAccount>([
  [
    'librarian',
    {
      username: 'librarian',
      password: 'librarian123',
      email: 'librarian@locallibrary.example',
      is_staff: true,
      can_mark_returned: true,
    },
  ],
  [
    'reader',
    {
      username: 'reader',
      password: 'reader123',
      email: 'reader@locallibrary.example',
      is_staff: false,
      can_mark_returned: false,
    },
  ],
]);

let nextAuthorId = 6;
let nextBookId = 6;

export function createAuthor(data: Omit<Author, 'id'>): Author {
  const author: Author = { id: nextAuthorId++, ...data };
  authors.set(author.id, author);
  return author;
}

export function updateAuthor(id: number, data: Omit<Author, 'id'>): Author | null {
  if (!authors.has(id)) return null;
  const updated: Author = { id, ...data };
  authors.set(id, updated);
  return updated;
}

export function deleteAuthor(id: number): boolean {
  for (const book of books.values()) {
    if (book.authorId === id) {
      book.authorId = null;
    }
  }
  return authors.delete(id);
}

export function createBook(data: Omit<Book, 'id'>): Book {
  const book: Book = { id: nextBookId++, ...data };
  books.set(book.id, book);
  return book;
}

export function updateBook(id: number, data: Omit<Book, 'id'>): Book | null {
  if (!books.has(id)) return null;
  const updated: Book = { id, ...data };
  books.set(id, updated);
  return updated;
}

export function deleteBook(id: number): boolean {
  for (const instance of bookInstances.values()) {
    if (instance.bookId === id) {
      instance.bookId = null;
    }
  }
  return books.delete(id);
}

export function createBookInstance(data: Omit<BookInstance, 'id'>): BookInstance {
  const instance: BookInstance = { id: crypto.randomUUID(), ...data };
  bookInstances.set(instance.id, instance);
  return instance;
}

export interface PaginationResult<T> {
  items: T[];
  is_paginated: boolean;
  page_obj: {
    number: number;
    has_previous: boolean;
    previous_page_number: number;
    has_next: boolean;
    next_page_number: number;
    paginator: {
      num_pages: number;
    };
  };
}

export function paginate<T>(allItems: T[], rawPage: unknown, perPage = 10): PaginationResult<T> {
  const numPages = Math.max(1, Math.ceil(allItems.length / perPage));
  let page = Number.parseInt(String(rawPage ?? '1'), 10);
  if (!Number.isFinite(page) || page < 1) page = 1;
  if (page > numPages) page = numPages;

  const start = (page - 1) * perPage;
  const items = allItems.slice(start, start + perPage);

  return {
    items,
    is_paginated: numPages > 1,
    page_obj: {
      number: page,
      has_previous: page > 1,
      previous_page_number: page - 1,
      has_next: page < numPages,
      next_page_number: page + 1,
      paginator: {
        num_pages: numPages,
      },
    },
  };
}
