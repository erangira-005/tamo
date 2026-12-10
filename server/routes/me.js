/* /api/me — things only the logged-in celebrant can see or do. */

const express = require('express');
const { requireUser } = require('../lib/auth');
const models = require('../models');

module.exports = function meRoutes(db) {
  const router = express.Router();
  router.use(requireUser); // every route below needs a logged-in user

  // GET /api/me/dashboard — stats, recent gifts and the share link for my list
  router.get('/dashboard', (req, res) => {
    res.json({ user: req.user, ...models.getDashboard(db, req.user.id) });
  });

  // POST /api/me/contributions/:id/thank — mark a gift as thanked
  router.post('/contributions/:id/thank', (req, res) => {
    models.markThanked(db, req.user.id, Number(req.params.id));
    res.json({ ok: true });
  });

  return router;
};
