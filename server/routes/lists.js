/* /api/lists — reading lists, creating them, and giving gifts. */

const express = require('express');
const v = require('../lib/validate');
const { badRequest, HttpError } = require('../lib/errors');
const { requireUser } = require('../lib/auth');
const payments = require('../lib/payments');
const models = require('../models');

const KINDS = ['item', 'group', 'fund', 'wish'];

module.exports = function listRoutes(db) {
  const router = express.Router();

  // GET /api/lists/:slug — public: anyone with the link can see the list.
  router.get('/:slug', (req, res) => {
    res.json({ list: models.getPublicList(db, req.params.slug) });
  });

  // POST /api/lists — create a list (must be logged in).
  // { type, names, headline?, date, city?, note?, address?, gifts: [{ kind, name, amount?, detail? }] }
  router.post('/', requireUser, (req, res) => {
    const b = req.body;
    if (!Array.isArray(b.gifts) || b.gifts.length === 0) throw badRequest('Add at least one gift to your list.');
    if (b.gifts.length > 100) throw badRequest('A list can have up to 100 gifts.');

    const type = v.oneOf(b.type, 'Type', ['wedding', 'birthday']);
    const data = {
      type,
      names: v.text(b.names, type === 'wedding' ? 'Your names' : 'Name', { max: 80 }),
      headline: v.text(b.headline, 'Headline', { max: 80, required: false }),
      date: v.date(b.date, 'Date'),
      city: v.text(b.city, 'City', { max: 60, required: false }),
      note: v.text(b.note, 'Note', { max: 500, required: false }),
      address: v.text(b.address, 'Delivery address', { max: 300, required: false }),
      gifts: b.gifts.map((g, i) => {
        const kind = v.oneOf(g.kind, `Gift ${i + 1} type`, KINDS);
        return {
          kind,
          name: v.text(g.name, `Gift ${i + 1} name`, { max: 100 }),
          amount: kind === 'wish' ? null : v.money(g.amount, `${g.name || 'Gift'} amount`, { min: 1000 }),
          detail: v.text(g.detail, 'Detail', { max: 200, required: false }),
          featured: kind === 'fund' && i === b.gifts.findIndex((x) => x.kind === 'fund'),
        };
      }),
    };
    if (!data.headline && type === 'birthday') data.headline = `${data.names}’s birthday`;
    if (!data.note) {
      data.note = type === 'wedding'
        ? 'Your presence is the best gift. If you’d like to give more, here are a few things we’d love.'
        : 'A few things I’d love this year. Thank you for celebrating with me!';
    }

    const slug = models.createList(db, req.user.id, data);
    res.status(201).json({ slug, list: models.getPublicList(db, slug) });
  });

  // POST /api/lists/:slug/contributions — a guest gives money or buys an item.
  // { giftId (or "cash"), amount?, name, message?, hideAmount?, method, account }
  router.post('/:slug/contributions', (req, res) => {
    const list = models.getListRow(db, req.params.slug);
    const b = req.body;
    const isCash = b.giftId === 'cash';
    const gift = isCash ? null : models.findGift(db, list.id, Number(b.giftId));

    if (gift && gift.kind === 'wish') throw badRequest('Wishes are granted with an offer, not a payment.');

    let amount;
    if (gift && gift.kind === 'item') {
      const taken = db.prepare("SELECT 1 FROM contributions WHERE gift_id = ? AND status = 'paid'").get(gift.id);
      if (taken) throw new HttpError(409, 'Someone has already bought this gift. Please pick another one.');
      amount = gift.price; // items cost their price, whatever the browser says
    } else {
      amount = v.money(b.amount, 'Amount');
    }

    const method = v.oneOf(b.method, 'Payment method', payments.METHODS);
    if (!payments.validAccount(method, b.account)) {
      throw badRequest(method === 'Card' ? 'Please enter a valid card number.' : 'Please enter a valid phone number.');
    }

    const result = payments.charge({ method, account: b.account, amount });
    const contribution = {
      listId: list.id,
      giftId: gift ? gift.id : null,
      giverName: v.text(b.name, 'Your name', { max: 80 }),
      amount,
      message: v.text(b.message, 'Message', { max: 500, required: false }),
      hideAmount: b.hideAmount ? 1 : 0,
      method,
      reference: result.reference,
      status: result.status,
      delivery: gift && gift.kind === 'item' ? 'ordered' : null,
    };
    models.addContribution(db, contribution);

    if (result.status === 'failed') {
      throw new HttpError(402, 'The payment didn’t go through. Please check the number and try again.');
    }

    const updated = gift ? models.giftsWithProgress(db, list.id).find((g) => g.id === gift.id) : null;
    res.status(201).json({
      reference: result.reference,
      status: result.status,
      amount,
      method,
      gift: updated,
      list: { slug: list.slug, names: list.names, type: list.type },
    });
  });

  // POST /api/lists/:slug/wishes/:giftId — a guest offers to grant a wish.
  router.post('/:slug/wishes/:giftId', (req, res) => {
    const list = models.getListRow(db, req.params.slug);
    const gift = models.findGift(db, list.id, Number(req.params.giftId));
    if (gift.kind !== 'wish') throw badRequest('That gift isn’t a wish.');

    models.addContribution(db, {
      listId: list.id,
      giftId: gift.id,
      giverName: v.text(req.body.name, 'Your name', { max: 80 }),
      amount: 0,
      message: v.text(req.body.message, 'Message', { max: 500, required: false }),
      hideAmount: 0,
      method: null,
      reference: payments.newReference(),
      status: 'paid',
    });
    res.status(201).json({ ok: true });
  });

  return router;
};
