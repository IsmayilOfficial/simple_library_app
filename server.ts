import path from 'node:path';
import express from 'express';
import session from 'express-session';
import { catalogRouter } from './src/routes/catalog.js';
import { accountsRouter } from './src/routes/accounts.js';

export interface SessionUser {
  username: string;
  fullName: string;
  email: string;
  is_staff: boolean;
  can_mark_returned: boolean;
}

export interface FlashMessage {
  type: 'success' | 'error';
  text: string;
}

declare module 'express-session' {
  interface SessionData {
    user?: SessionUser | null;
    num_visits?: number;
    flash?: FlashMessage | null;
  }
}

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(process.cwd(), 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  session({
    secret: process.env.SESSION_SECRET || process.env.DJANGO_SECRET_KEY || 'local-library-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
    },
  }),
);

app.use((req, res, next) => {
  res.locals.user = req.session.user ?? null;
  res.locals.requestPath = req.originalUrl.split('?')[0] || '/';
  res.locals.is_paginated = false;
  res.locals.page_obj = null;
  res.locals.flash = req.session.flash ?? null;
  if (req.session.flash) {
    delete req.session.flash;
  }
  next();
});

app.use('/static', express.static(path.join(process.cwd(), 'public')));
app.use('/assets/images', express.static(path.join(process.cwd(), 'src/assets/images')));

app.get('/', (_req, res) => {
  res.redirect('/catalog/');
});

app.use('/catalog', catalogRouter);
app.use('/accounts', accountsRouter);

app.use('/admin', (_req, res) => {
  res.redirect('/catalog/borrowed/');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Local Library server listening on http://0.0.0.0:${PORT}`);
});
