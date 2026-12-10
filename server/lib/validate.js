/* Checks what the browser sends before we trust it.
   Rule of the backend: never trust input. Anyone can send anything to an API. */

const { badRequest } = require('./errors');

/** A required piece of text, trimmed, with a maximum length. */
function text(value, field, { max = 200, required = true } = {}) {
  if (value === undefined || value === null || String(value).trim() === '') {
    if (required) throw badRequest(`${field} is required.`);
    return null;
  }
  const s = String(value).trim();
  if (s.length > max) throw badRequest(`${field} must be ${max} characters or fewer.`);
  return s;
}

/** A whole number of Rwandan francs within limits. */
function money(value, field, { min = 500, max = 50000000 } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n)) throw badRequest(`${field} must be a whole number.`);
  if (n < min) throw badRequest(`${field} must be at least ${min.toLocaleString('en-US')} RWF.`);
  if (n > max) throw badRequest(`${field} is too large.`);
  return n;
}

function oneOf(value, field, options) {
  if (!options.includes(value)) throw badRequest(`${field} must be one of: ${options.join(', ')}.`);
  return value;
}

/** YYYY-MM-DD that is a real date. */
function date(value, field) {
  const s = text(value, field, { max: 10 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) {
    throw badRequest(`${field} must be a date like 2027-03-20.`);
  }
  return s;
}

function email(value) {
  const s = text(value, 'Email', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw badRequest('Please enter a valid email address.');
  return s;
}

function password(value) {
  if (typeof value !== 'string' || value.length < 8) {
    throw badRequest('Password must be at least 8 characters.');
  }
  if (value.length > 200) throw badRequest('Password is too long.');
  return value;
}

module.exports = { text, money, oneOf, date, email, password };
