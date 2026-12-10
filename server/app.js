/* Builds the Express app: the web pages, the API, and error handling.
   Kept separate from index.js so tests can create an app with a test database. */

const path = require('path');
const express = require('express');
const { loadUser } = require('./lib/auth');
const { HttpError } = require('./lib/errors');
const models = require('./models');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind a host like Render, so req.ip is the visitor's IP

  // Basic security headers on every response.
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('X-Frame-Options', 'DENY');
    next();
  });

  app.use(express.json({ limit: '100kb' })); // read JSON bodies into req.body
  app.use(loadUser(db));                     // sets req.user if logged in

  // ----- API -----
  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', require('./routes/auth')(db));
  app.use('/api/lists', require('./routes/lists')(db));
  app.use('/api/me', require('./routes/me')(db));
  app.use('/api', (req, res, next) => next(new HttpError(404, 'No such API route.')));

  // ----- Web pages (the front end) -----
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

  // Pretty list links: /aline-eric shows the registry page for that list.
  app.get('/:slug', (req, res, next) => {
    const { slug } = req.params;
    if (!/^[a-z0-9-]{1,60}$/.test(slug) || models.RESERVED.has(slug)) return next();
    const exists = db.prepare('SELECT 1 FROM lists WHERE slug = ?').get(slug);
    if (!exists) return next();
    res.sendFile(path.join(PUBLIC_DIR, 'registry.html'));
  });

  // Anything else: a friendly 404 page.
  app.use((req, res) => {
    res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
  });

  // ----- Errors -----
  // Any error thrown in a route ends up here and is sent back as JSON.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') err = new HttpError(400, 'The request body isn’t valid JSON.');
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message });
  });

  return app;
}

module.exports = { createApp };
