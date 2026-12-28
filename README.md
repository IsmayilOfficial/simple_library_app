# Local Library — Editorial Reading Room & Circulation Platform

[![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![EJS](https://img.shields.io/badge/Templates-EJS-B4CA65)](https://ejs.co/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

An archival, modern-classic library catalog and circulation system. Built with **Node.js**, **Express**, **TypeScript**, and **Tailwind CSS**, Local Library delivers a warm editorial aesthetic inspired by institutional reading rooms alongside full-lifecycle library operations: live search, faceted genre filtering, instant book borrowing and returns, physical copy tracking, and a librarian circulation desk.

---

## Visual Showcase

### 1. Curated Catalog & Reading Room
The catalog home provides an immediate overview of collection statistics, a live search portal, quick genre navigation, and featured acquisitions bound in fine-press cloth covers.

![Local Library Catalog Home](docs/screenshots/catalog-home.jpg)

---

### 2. Book Monograph & Physical Copy Inventory
Each title features a complete bibliographic record with ISBN-13, language, summary, and real-time physical copy availability. Members can borrow available copies directly with a single click.

![Local Library Book Detail & Lending](docs/screenshots/book-detail.jpg)

---

### 3. Circulation Desk & Staff Workspace
Staff librarians access a dedicated circulation dashboard to track all active loans, filter overdue checkouts, renew loan periods up to 4 weeks, process returned books, and manage member accounts.

![Circulation Desk Dashboard](docs/screenshots/circulation-desk.jpg)

---

## Core Capabilities

### Curated Catalog & Discovery
- **Full-Text Catalog Search**: Search in real time across book titles, authors, summaries, and 13-digit ISBNs.
- **Faceted Filters**: Narrow the collection by genre (Science Fiction, Fantasy, Classic Literature, Mystery, Non-fiction) and copy availability (Available, On loan, Reserved, Maintenance).
- **Collection Metrics**: Live count of cataloged titles, total physical copies, currently available copies, and registered authors.
- **Editorial Typography**: Typographic pairing using *Fraunces* (editorial serif) and *Plus Jakarta Sans* over a warm alabaster paper canvas (`#FBF9F5`).

### Circulation & Member Lending
- **14-Day Lending Cycle**: One-click checkout for registered members with automatic due date computation.
- **Direct Returns**: Members can return checked-out books directly from their **My Loans** dashboard or from the book's copy list.
- **Renewal Validation**: Librarians can extend due dates by up to 4 weeks with strict date-range validation.
- **Overdue Tracking**: Visual indicators and dedicated filter tabs identify books overdue for return.

### Inventory & Physical Copies
- **Unique Copy Tracking**: Every physical copy has a dedicated UUID, publisher imprint details, acquisition status, and borrower reference.
- **Copy Management (CRUD)**: Librarians can add new physical editions, update copy status, or retire lost or damaged volumes.

### Author Monograph Index
- **Biographical Records**: Full name, birth and death dates, and cataloged bibliography for each author.
- **Author Management**: Staff can register new authors, update biographies, or remove author records with automatic orphan protection.

### Access Control & Member Accounts
- **Dual-Role RBAC**: 
  - **Member (`reader`)**: Browse catalog, borrow available copies, view personal loans, and return borrowed books.
  - **Staff Librarian (`librarian`)**: Full catalog curation (add/edit/delete books and authors), manage physical copies, renew loans, process any returns, and administer member accounts.
- **One-Click Demo Switcher**: Instant role switching on the Sign In page for seamless demonstration.
- **Member Directory**: Staff can add new accounts, promote members to librarians, or revoke access.

---

## Architecture & Technology Stack

```
┌────────────────────────────────────────────────────────┐
│                   Browser Client                       │
│  (EJS Views · Tailwind CSS v4 · Responsive Viewport)   │
└──────────────────────────▲─────────────────────────────┘
                           │ HTTP / Sessions
┌──────────────────────────▼─────────────────────────────┐
│                 Express 5 Application                  │
│  ┌───────────────────────┬──────────────────────────┐  │
│  │   Catalog Router      │    Accounts Router       │  │
│  │   (/catalog/*)        │    (/accounts/*)         │  │
│  └───────────────────────┴──────────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │    Middleware: Session Auth · RBAC · Flash       │  │
│  └──────────────────────────────────────────────────┘  │
└──────────────────────────▲─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│                 Data & Storage Layer                   │
│  In-Memory Seeded Store (Books, Authors, Copies, Users)│
│  Ready for Cloud SQL (PostgreSQL) or Firestore Sync    │
└────────────────────────────────────────────────────────┘
```

| Layer | Technology | Details |
|---|---|---|
| **Runtime** | Node.js 22 (ESM) | High performance, standards-compliant JavaScript runtime |
| **Server Framework** | Express 5 | Fast, minimalist web framework with TypeScript |
| **Styling** | Tailwind CSS v4 | Custom `@theme` tokens for warm alabaster surfaces and typography |
| **Templating** | EJS | Modular layouts with shared header, navigation, and pagination partials |
| **Typography** | Google Fonts | *Fraunces*, *Plus Jakarta Sans*, and *IBM Plex Mono* |
| **Authentication** | `express-session` | Cookie-backed user sessions with role authorization |
| **Tooling** | `tsx` & `tsc` | Zero-overhead TypeScript execution and type checking |

---

## Project Structure

```
├── docs/
│   └── screenshots/          # High-resolution documentation images
│       ├── catalog-home.jpg
│       ├── book-detail.jpg
│       └── circulation-desk.jpg
├── public/
│   ├── css/                  # Compiled Tailwind stylesheet (app.css)
│   ├── images/               # UML schema diagram and static assets
│   └── screenshots/          # Static-served screenshots
├── src/
│   ├── assets/images/        # High-fidelity book cover & reading room imagery
│   ├── data/
│   │   └── store.ts          # In-memory data store, CRUD helpers & demo records
│   ├── routes/
│   │   ├── accounts.ts       # Auth, session login/logout, demo switch & registration
│   │   └── catalog.ts        # Catalog browsing, filtering, CRUD & circulation
│   └── styles/
│       └── app.css           # Tailwind v4 configuration and editorial design tokens
├── views/
│   ├── catalog/              # Catalog EJS templates (index, books, detail, desk)
│   ├── partials/             # Header, footer, navigation, and pagination partials
│   └── registration/         # Authentication and password reset views
├── .env.example              # Environment variable template
├── package.json              # NPM dependencies and build scripts
├── server.ts                 # Express application entrypoint
└── tsconfig.json             # TypeScript compiler configuration
```

---

## Quickstart

### Prerequisites
- **Node.js**: v20 or v22+
- **npm**: v10+

### 1. Clone & Install
```bash
git clone https://github.com/IsmayilOfficial/simple_library_app.git
cd simple_library_app
npm install
```

### 2. Environment Configuration
Copy the sample environment file:
```bash
cp .env.example .env
```

Default variables:
```env
PORT=3000
SESSION_SECRET=local-library-dev-secret
```

### 3. Run in Development Mode
Compiles Tailwind CSS and launches the server with live hot reload via `tsx`:
```bash
npm run dev
```

Visit the application in your browser at `http://localhost:3000`.

### 4. Build for Production
```bash
npm run build
npm start
```

---

## Default Accounts

For immediate testing, two pre-seeded accounts are available:

| Account Role | Username | Password | Access Level |
|---|---|---|---|
| **Staff Librarian** | `librarian` | `librarian123` | Full access: catalog CRUD, copy management, circulation desk, member directory |
| **Library Member** | `reader` | `reader123` | Member access: browse books, borrow available copies, view/return active loans |

*Quick tip: Use the **Quick Demo Sign-In** buttons on `/accounts/login/` to switch roles instantly.*

---

## Route Reference

### Catalog Endpoints (`/catalog`)
| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/catalog/` | Public | Reading room showcase, collection metrics & featured books |
| `GET` | `/catalog/books/` | Public | Catalog with title/ISBN search, genre & status filters, sorting |
| `GET` | `/catalog/book/:id` | Public | Book monograph, bibliographical metadata & copy availability |
| `GET` | `/catalog/book/create/` | Staff | Form to add a new book and optional initial copy |
| `POST` | `/catalog/book/create/` | Staff | Create new catalog title |
| `GET` | `/catalog/book/:id/update/`| Staff | Edit existing book details |
| `POST` | `/catalog/book/:id/update/`| Staff | Save book modifications |
| `GET` | `/catalog/book/:id/delete/`| Staff | Confirm deletion of book and its physical copies |
| `POST` | `/catalog/book/:id/delete/`| Staff | Remove book from catalog |
| `POST` | `/catalog/copy/:id/borrow/`| Member | Borrow an available physical copy (14 days) |
| `POST` | `/catalog/copy/:id/return/`| Member/Staff | Return a checked-out book |
| `GET` | `/catalog/book/:id/copy/create/` | Staff | Form to add a physical copy to an existing book |
| `POST` | `/catalog/book/:id/copy/create/` | Staff | Save new physical copy |
| `GET` | `/catalog/copy/:id/update/` | Staff | Edit copy details (status, imprint, due date) |
| `POST` | `/catalog/copy/:id/update/` | Staff | Update copy details |
| `POST` | `/catalog/copy/:id/delete/` | Staff | Delete a physical copy |
| `GET` | `/catalog/authors/` | Public | Directory of cataloged authors with search |
| `GET` | `/catalog/author/:id` | Public | Author biography and cataloged works |
| `GET` | `/catalog/author/create/`| Staff | Register new author |
| `POST` | `/catalog/author/create/`| Staff | Save new author record |
| `GET` | `/catalog/author/:id/update/` | Staff | Edit author biography |
| `POST` | `/catalog/author/:id/update/` | Staff | Save author changes |
| `GET` | `/catalog/author/:id/delete/` | Staff | Confirm author removal |
| `POST` | `/catalog/author/:id/delete/` | Staff | Remove author record |
| `GET` | `/catalog/mybooks/` | Member | View books on loan to the active session user |
| `GET` | `/catalog/borrowed/` | Staff | Circulation desk listing all loans with overdue filter |
| `GET` | `/catalog/book/:id/renew/` | Staff | Librarian form to extend due date (+1 to 4 weeks) |
| `POST` | `/catalog/book/:id/renew/` | Staff | Save loan renewal |
| `GET` | `/catalog/members/` | Staff | Member accounts directory and registration tool |
| `POST` | `/catalog/members/create/` | Staff | Create a new user or staff account |
| `POST` | `/catalog/members/:username/toggle-role/` | Staff | Toggle user between Member and Staff |
| `POST` | `/catalog/members/:username/delete/` | Staff | Remove user account and return active loans |

### Authentication Endpoints (`/accounts`)
| Method | Path | Description |
|---|---|---|
| `GET` / `POST` | `/accounts/login/` | Member and staff authentication |
| `POST` | `/accounts/demo/` | Quick one-click demo login for `reader` or `librarian` |
| `GET` / `POST` | `/accounts/register/` | Public member account creation |
| `GET` | `/accounts/logout/` | End user session |
| `GET` / `POST` | `/accounts/password_reset/` | Password recovery workflow |

---

## Database Migration Path

Local Library ships with a fully seeded in-memory data store for zero-friction local development and testing. To connect persistent cloud databases:

- **Cloud SQL (PostgreSQL)**: The data models map directly to PostgreSQL tables (`books`, `authors`, `genres`, `languages`, `book_instances`, `users`). Add Drizzle ORM or Prisma to connect to Cloud SQL Unix Domain Sockets.
- **Firebase Firestore**: Collection schemas map to `books`, `authors`, `book_instances`, and `users` documents with role security rules enforced in `firestore.rules`.

---

## License

This project is licensed under the [MIT License](LICENSE).