/* /api/auth — sign up, log in, log out, and "who am I?" */

const express = require('express');
const v = require('../lib/validate');
const { badRequest, HttpError } = require('../lib/errors');
const {
  hashPassword, verifyPassword, createSession, setSessionCookie, clearSessionCookie,
} = require('../lib/auth');

/** Very small rate limiter: at most `max` attempts per IP per window. */
function limiter({ max, windowMs }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const entry = hits.get(req.ip) || { count: 0, start: now };
    if (now - entry.start > windowMs) { entry.count = 0; entry.start = now; }
    entry.count += 1;
    hits.set(req.ip, entry);
    if (entry.count > max) return next(new HttpError(429, 'Too many attempts. Please wait a few minutes.'));
    next();
  };
}

module.exports = function authRoutes(db) {
  const router = express.Router();
  const slowDown = limiter({ max: 20, windowMs: 15 * 60 * 1000 });

  // POST /api/auth/signup  { name, email, password }
  router.post('/signup', slowDown, (req, res) => {
    const name = v.text(req.body.name, 'Name', { max: 80 });
    const email = v.email(req.body.email);
    const password = v.password(req.body.password);

    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      throw badRequest('An account with this email already exists. Try logging in.');
    }
    const { lastInsertRowid: id } = db.prepare(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    ).run(name, email, hashPassword(password));

    setSessionCookie(res, createSession(db, id));
    res.status(201).json({ user: { id, name, email } });
  });

  // POST /api/auth/login  { email, password }
  router.post('/login', slowDown, (req, res) => {
    const email = v.email(req.body.email);
    const password = String(req.body.password || '');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

    // Same message whether the email or the password is wrong, so attackers
    // can't use this form to find out who has an account.
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new HttpError(401, 'Wrong email or password.');
    }
    setSessionCookie(res, createSession(db, user.id));
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  });

  // POST /api/auth/logout
  router.post('/logout', (req, res) => {
    if (req.sessionToken) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // GET /api/auth/me  -> the logged-in user, or null
  router.get('/me', (req, res) => {
    res.json({ user: req.user });
  });

  return router;
};
