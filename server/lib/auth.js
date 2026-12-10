/* Accounts and log-in sessions.

   Passwords: we store a "hash" made with scrypt, a slow one-way function.
   Even if someone steals the database they can't read the passwords back.

   Sessions: after logging in, the server makes a long random token, saves it in
   the sessions table and gives it to the browser in an HttpOnly cookie
   (JavaScript on the page can't read it, which protects against theft).
   Every request sends the cookie back, so we know who is asking. */

const crypto = require('crypto');
const { unauthorized } = require('./errors');

const COOKIE = 'tamo_session';
const SESSION_DAYS = 30;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const attempt = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  // timingSafeEqual takes the same time whether the first or last byte differs,
  // so attackers can't guess the hash bit by bit by measuring response times.
  return attempt.length === expected.length && crypto.timingSafeEqual(attempt, expected);
}

function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expires);
  return { token, expires };
}

function setSessionCookie(res, { token, expires }) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires: new Date(expires),
    path: '/',
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

/** Reads one cookie from the request header ("a=1; tamo_session=abc"). */
function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** Middleware: sets req.user if a valid session cookie came with the request. */
function loadUser(db) {
  const find = db.prepare(`
    SELECT u.id, u.name, u.email FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ?`);
  return (req, res, next) => {
    const token = readCookie(req, COOKIE);
    req.sessionToken = token;
    req.user = token ? find.get(token, new Date().toISOString()) || null : null;
    next();
  };
}

/** Middleware: stops the request with 401 if nobody is logged in. */
function requireUser(req, res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

module.exports = {
  hashPassword, verifyPassword, createSession, setSessionCookie, clearSessionCookie,
  loadUser, requireUser, COOKIE,
};
