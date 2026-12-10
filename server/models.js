/* All the database questions ("queries") the app asks, in one place.
   Routes call these functions; they never write SQL themselves.
   The "?" in each query is filled in safely by the database driver, which stops
   SQL injection (someone typing SQL into a form field to attack the database). */

const { notFound, badRequest } = require('./lib/errors');

const GIFT_ICONS = {
  item: 'gift', group: 'gift', fund: 'money', wish: 'star',
};
const TONES = ['pink', 'blue', 'gold', 'green'];

/** "Aline & Eric" -> "aline-eric"; adds -2, -3… if the link is taken. */
function makeSlug(db, names) {
  const base = names.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'list';
  const exists = db.prepare('SELECT 1 FROM lists WHERE slug = ?');
  let slug = base;
  for (let i = 2; exists.get(slug) || RESERVED.has(slug); i += 1) slug = `${base}-${i}`;
  return slug;
}

// Links that are pages or folders of the site, so no list can use them.
const RESERVED = new Set(['api', 'css', 'js', 'index', 'create', 'registry', 'checkout',
  'success', 'dashboard', 'login', 'signup', 'logout', 'admin', 'about', 'help']);

/** Adds raised / givers / takenBy to each gift, worked out from contributions. */
function giftsWithProgress(db, listId) {
  const gifts = db.prepare('SELECT * FROM gifts WHERE list_id = ? ORDER BY position, id').all(listId);
  const totals = db.prepare(`
    SELECT gift_id, SUM(amount) AS raised, COUNT(*) AS givers
    FROM contributions WHERE list_id = ? AND status = 'paid' AND gift_id IS NOT NULL
    GROUP BY gift_id`).all(listId);
  const firstGiver = db.prepare(`
    SELECT giver_name FROM contributions
    WHERE gift_id = ? AND status = 'paid' ORDER BY id LIMIT 1`);
  const byGift = new Map(totals.map((t) => [t.gift_id, t]));

  return gifts.map((g) => {
    const t = byGift.get(g.id) || { raised: 0, givers: 0 };
    const target = g.kind === 'fund' ? g.goal : g.price;
    const gift = {
      id: g.id,
      kind: g.kind,
      name: g.name,
      icon: g.icon,
      tone: g.tone,
      detail: g.detail,
      featured: Boolean(g.featured),
      price: g.price,
      goal: g.goal,
      raised: t.raised,
      givers: t.givers,
      remaining: target ? Math.max(0, target - t.raised) : null,
      takenBy: null,
    };
    // An item is taken once someone buys it; a group gift once it's fully funded.
    if (g.kind === 'item' && t.givers > 0) gift.takenBy = firstGiver.get(g.id).giver_name;
    if (g.kind === 'group' && target && t.raised >= target) gift.takenBy = 'friends';
    return gift;
  });
}

/** A list as guests see it. Never includes the address or the owner's email. */
function getPublicList(db, slug) {
  const list = db.prepare('SELECT * FROM lists WHERE slug = ?').get(slug);
  if (!list) throw notFound('We couldn’t find that list. Check the link and try again.');
  return {
    slug: list.slug,
    type: list.type,
    names: list.names,
    headline: list.headline,
    date: list.event_date,
    city: list.city,
    note: list.note,
    verified: Boolean(list.verified),
    gifts: giftsWithProgress(db, list.id),
  };
}

function getListRow(db, slug) {
  const list = db.prepare('SELECT * FROM lists WHERE slug = ?').get(slug);
  if (!list) throw notFound('We couldn’t find that list.');
  return list;
}

/** Creates a list and its gifts in one transaction: all saved, or nothing. */
function createList(db, userId, data) {
  const insertList = db.prepare(`
    INSERT INTO lists (user_id, slug, type, names, headline, event_date, city, note, address)
    VALUES (@userId, @slug, @type, @names, @headline, @date, @city, @note, @address)`);
  const insertGift = db.prepare(`
    INSERT INTO gifts (list_id, kind, name, icon, tone, price, goal, detail, featured, position)
    VALUES (@listId, @kind, @name, @icon, @tone, @price, @goal, @detail, @featured, @position)`);

  const run = db.transaction(() => {
    const slug = makeSlug(db, data.names);
    const { lastInsertRowid: listId } = insertList.run({
      userId, slug, type: data.type, names: data.names, headline: data.headline ?? null,
      date: data.date, city: data.city ?? null, note: data.note ?? null, address: data.address ?? null,
    });
    data.gifts.forEach((g, i) => insertGift.run({
      listId,
      kind: g.kind,
      name: g.name,
      icon: g.icon || GIFT_ICONS[g.kind],
      tone: g.tone || TONES[i % TONES.length],
      price: g.kind === 'item' || g.kind === 'group' ? g.amount : null,
      goal: g.kind === 'fund' ? g.amount : null,
      detail: g.detail || null,
      featured: g.featured ? 1 : 0,
      position: i,
    }));
    return slug;
  });
  return run();
}

function addContribution(db, c) {
  const info = db.prepare(`
    INSERT INTO contributions
      (list_id, gift_id, giver_name, amount, message, hide_amount, method, reference, status, delivery, created_at)
    VALUES (@listId, @giftId, @giverName, @amount, @message, @hideAmount, @method, @reference, @status, @delivery,
            COALESCE(@createdAt, datetime('now')))`).run({
    listId: c.listId,
    giftId: c.giftId ?? null,
    giverName: c.giverName,
    amount: c.amount,
    message: c.message ?? null,
    hideAmount: c.hideAmount ? 1 : 0,
    method: c.method ?? null,
    reference: c.reference,
    status: c.status,
    delivery: c.delivery ?? null,
    createdAt: c.createdAt ?? null,
  });
  return info.lastInsertRowid;
}

/** Everything the celebrant's dashboard needs. */
function getDashboard(db, userId) {
  const list = db.prepare('SELECT * FROM lists WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
  if (!list) return { list: null };

  const gifts = giftsWithProgress(db, list.id);
  const paid = db.prepare(`
    SELECT c.*, g.name AS gift_name, g.kind AS gift_kind FROM contributions c
    LEFT JOIN gifts g ON g.id = c.gift_id
    WHERE c.list_id = ? AND c.status = 'paid' ORDER BY c.id DESC`).all(list.id);

  const cashRaised = paid.filter((c) => c.gift_kind !== 'item').reduce((sum, c) => sum + c.amount, 0);
  // Money in funds and plain money gifts can be withdrawn now. Group gifts are
  // held until fully funded, then tamo orders the item.
  const withdrawable = paid.filter((c) => c.gift_kind === 'fund' || c.gift_id === null)
    .reduce((sum, c) => sum + c.amount, 0);
  const itemGifts = gifts.filter((g) => g.kind === 'item' || g.kind === 'group');

  return {
    list: {
      slug: list.slug, type: list.type, names: list.names, date: list.event_date,
      city: list.city, address: list.address,
    },
    stats: {
      cashRaised,
      withdrawable,
      itemsGifted: itemGifts.filter((g) => g.takenBy).length,
      itemsTotal: itemGifts.length,
      guests: new Set(paid.map((c) => c.giver_name.toLowerCase())).size,
    },
    gifts,
    recent: paid.slice(0, 10).map((c) => ({
      id: c.id,
      giverName: c.giver_name,
      giftName: c.gift_name,
      giftKind: c.gift_kind,
      // The celebrant sees amounts unless the guest chose to hide theirs.
      amount: c.hide_amount ? null : c.amount,
      message: c.message,
      delivery: c.delivery,
      thanked: Boolean(c.thanked),
      createdAt: c.created_at,
    })),
  };
}

function markThanked(db, userId, contributionId) {
  const row = db.prepare(`
    SELECT c.id FROM contributions c JOIN lists l ON l.id = c.list_id
    WHERE c.id = ? AND l.user_id = ?`).get(contributionId, userId);
  if (!row) throw notFound('Gift not found.');
  db.prepare('UPDATE contributions SET thanked = 1 WHERE id = ?').run(contributionId);
}

function findGift(db, listId, giftId) {
  const gift = db.prepare('SELECT * FROM gifts WHERE id = ? AND list_id = ?').get(giftId, listId);
  if (!gift) throw badRequest('That gift isn’t on this list.');
  return gift;
}

module.exports = {
  makeSlug, getPublicList, getListRow, createList, addContribution, getDashboard,
  markThanked, findGift, giftsWithProgress, RESERVED,
};
