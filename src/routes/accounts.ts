import { Router } from 'express';
import { users } from '../data/store.js';

export const accountsRouter = Router();

accountsRouter.get('/login/', (req, res) => {
  const nextUrl = typeof req.query.next === 'string' ? req.query.next : '';
  res.render('registration/login', {
    title: 'Local Library',
    next: nextUrl,
    hasError: false,
  });
});

accountsRouter.post('/login/', (req, res) => {
  const username = String(req.body.username ?? '').trim();
  const password = String(req.body.password ?? '');
  const nextUrl = typeof req.body.next === 'string' && req.body.next.startsWith('/') ? req.body.next : '/';

  const account = users.get(username);
  if (!account || account.password !== password) {
    return res.render('registration/login', {
      title: 'Local Library',
      next: nextUrl === '/' ? '' : nextUrl,
      hasError: true,
    });
  }

  req.session.user = {
    username: account.username,
    email: account.email,
    is_staff: account.is_staff,
    can_mark_returned: account.can_mark_returned,
  };

  return res.redirect(nextUrl);
});

accountsRouter.get('/logout/', (req, res) => {
  req.session.user = null;
  res.locals.user = null;
  res.render('registration/logged_out', {
    title: 'Local Library',
  });
});

accountsRouter.get('/password_reset/', (_req, res) => {
  res.render('registration/password_reset_form', {
    title: 'Local Library',
    error: null,
  });
});

accountsRouter.post('/password_reset/', (req, res) => {
  const email = String(req.body.email ?? '').trim();
  if (!email || !email.includes('@')) {
    return res.render('registration/password_reset_form', {
      title: 'Local Library',
      error: 'Enter a valid email address.',
    });
  }

  console.log(`[Email Console Backend] Password reset requested for ${email}: /accounts/reset/demo/token/`);
  return res.redirect('/accounts/password_reset/done/');
});

accountsRouter.get('/password_reset/done/', (_req, res) => {
  res.render('registration/password_reset_done', {
    title: 'Local Library',
  });
});

accountsRouter.get('/reset/:uidb64/:token/', (_req, res) => {
  res.render('registration/password_reset_confirm', {
    title: 'Local Library',
    validlink: true,
    errors: { new_password1: null, new_password2: null },
  });
});

accountsRouter.post('/reset/:uidb64/:token/', (req, res) => {
  const pw1 = String(req.body.new_password1 ?? '');
  const pw2 = String(req.body.new_password2 ?? '');

  if (pw1.length < 4) {
    return res.render('registration/password_reset_confirm', {
      title: 'Local Library',
      validlink: true,
      errors: {
        new_password1: 'Password must be at least 4 characters.',
        new_password2: null,
      },
    });
  }

  if (pw1 !== pw2) {
    return res.render('registration/password_reset_confirm', {
      title: 'Local Library',
      validlink: true,
      errors: {
        new_password1: null,
        new_password2: 'The two password fields didn\'t match.',
      },
    });
  }

  return res.redirect('/accounts/reset/done/');
});

accountsRouter.get('/reset/done/', (_req, res) => {
  res.render('registration/password_reset_complete', {
    title: 'Local Library',
  });
});
