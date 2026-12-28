import { Router } from 'express';
import { createUserAccount, users } from '../data/store.js';

export const accountsRouter = Router();

accountsRouter.get('/login/', (req, res) => {
  const nextUrl = typeof req.query.next === 'string' ? req.query.next : '';
  res.render('registration/login', {
    title: 'Sign In — Local Library',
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
      title: 'Sign In — Local Library',
      next: nextUrl === '/' ? '' : nextUrl,
      hasError: true,
    });
  }

  req.session.user = {
    username: account.username,
    fullName: account.fullName,
    email: account.email,
    is_staff: account.is_staff,
    can_mark_returned: account.can_mark_returned,
  };
  req.session.flash = { type: 'success', text: `Signed in as ${account.fullName} (${account.username}).` };

  return res.redirect(nextUrl);
});

accountsRouter.post('/demo/', (req, res) => {
  const role = String(req.body.role ?? 'reader');
  const nextUrl = typeof req.body.next === 'string' && req.body.next.startsWith('/') ? req.body.next : '/catalog/';
  const account = users.get(role === 'librarian' ? 'librarian' : 'reader');

  if (!account) {
    return res.redirect('/accounts/login/');
  }

  req.session.user = {
    username: account.username,
    fullName: account.fullName,
    email: account.email,
    is_staff: account.is_staff,
    can_mark_returned: account.can_mark_returned,
  };
  req.session.flash = {
    type: 'success',
    text: `Signed in with ${account.is_staff ? 'Librarian' : 'Member'} account (${account.username}).`,
  };

  return res.redirect(nextUrl);
});

accountsRouter.get('/register/', (_req, res) => {
  res.render('registration/register', {
    title: 'Join Library — Local Library',
    form: { username: '', fullName: '', email: '' },
    error: null,
  });
});

accountsRouter.post('/register/', (req, res) => {
  const username = String(req.body.username ?? '').trim();
  const fullName = String(req.body.fullName ?? '').trim();
  const email = String(req.body.email ?? '').trim();
  const password = String(req.body.password ?? '');
  const confirmPassword = String(req.body.confirmPassword ?? '');

  if (!fullName) {
    return res.render('registration/register', {
      title: 'Join Library — Local Library',
      form: { username, fullName, email },
      error: 'Full name is required.',
    });
  }

  if (!email || !email.includes('@')) {
    return res.render('registration/register', {
      title: 'Join Library — Local Library',
      form: { username, fullName, email },
      error: 'Please enter a valid email address.',
    });
  }

  if (password.length < 4) {
    return res.render('registration/register', {
      title: 'Join Library — Local Library',
      form: { username, fullName, email },
      error: 'Password must be at least 4 characters.',
    });
  }

  if (password !== confirmPassword) {
    return res.render('registration/register', {
      title: 'Join Library — Local Library',
      form: { username, fullName, email },
      error: 'Passwords do not match.',
    });
  }

  const created = createUserAccount({
    username,
    fullName,
    email,
    password,
    is_staff: false,
    can_mark_returned: false,
  });

  if (!created.ok || !created.user) {
    return res.render('registration/register', {
      title: 'Join Library — Local Library',
      form: { username, fullName, email },
      error: created.error ?? 'Could not create account.',
    });
  }

  req.session.user = {
    username: created.user.username,
    fullName: created.user.fullName,
    email: created.user.email,
    is_staff: created.user.is_staff,
    can_mark_returned: created.user.can_mark_returned,
  };
  req.session.flash = { type: 'success', text: `Welcome to Local Library, ${created.user.fullName}.` };

  return res.redirect('/catalog/');
});

accountsRouter.get('/logout/', (req, res) => {
  req.session.user = null;
  res.locals.user = null;
  res.render('registration/logged_out', {
    title: 'Signed Out — Local Library',
  });
});

accountsRouter.get('/password_reset/', (_req, res) => {
  res.render('registration/password_reset_form', {
    title: 'Reset Password — Local Library',
    error: null,
  });
});

accountsRouter.post('/password_reset/', (req, res) => {
  const email = String(req.body.email ?? '').trim();
  if (!email || !email.includes('@')) {
    return res.render('registration/password_reset_form', {
      title: 'Reset Password — Local Library',
      error: 'Enter a valid email address.',
    });
  }

  return res.redirect('/accounts/password_reset/done/');
});

accountsRouter.get('/password_reset/done/', (_req, res) => {
  res.render('registration/password_reset_done', {
    title: 'Password Reset Sent — Local Library',
  });
});

accountsRouter.get('/reset/:uidb64/:token/', (_req, res) => {
  res.render('registration/password_reset_confirm', {
    title: 'Set New Password — Local Library',
    validlink: true,
    errors: { new_password1: null, new_password2: null },
  });
});

accountsRouter.post('/reset/:uidb64/:token/', (req, res) => {
  const pw1 = String(req.body.new_password1 ?? '');
  const pw2 = String(req.body.new_password2 ?? '');

  if (pw1.length < 4) {
    return res.render('registration/password_reset_confirm', {
      title: 'Set New Password — Local Library',
      validlink: true,
      errors: {
        new_password1: 'Password must be at least 4 characters.',
        new_password2: null,
      },
    });
  }

  if (pw1 !== pw2) {
    return res.render('registration/password_reset_confirm', {
      title: 'Set New Password — Local Library',
      validlink: true,
      errors: {
        new_password1: null,
        new_password2: "The two password fields didn't match.",
      },
    });
  }

  return res.redirect('/accounts/reset/done/');
});

accountsRouter.get('/reset/done/', (_req, res) => {
  res.render('registration/password_reset_complete', {
    title: 'Password Changed — Local Library',
  });
});
