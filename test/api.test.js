/* Automated tests for the API. Run with: npm test
   Each test run uses a fresh in-memory database, so real data is never touched. */

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { openDatabase } = require('../server/db');
const { createApp } = require('../server/app');
const { seed, DEMO_PASSWORD } = require('../server/seed');

let server;
let base;
let db;

before(async () => {
  db = openDatabase(':memory:');
  seed(db);
  server = createApp(db).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => { server.close(); db.close(); });

/** Small helper: calls the API and remembers the session cookie like a browser. */
function client() {
  let cookie = '';
  return async (path, { method = 'GET', body } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json().catch(() => null) };
  };
}

test('public list shows progress but never the private address', async () => {
  const call = client();
  const { status, body } = await call('/api/lists/aline-eric');
  assert.equal(status, 200);
  const fund = body.list.gifts.find((g) => g.name === 'Honeymoon fund');
  assert.equal(fund.raised, 1240000);
  assert.equal(fund.givers, 18);
  assert.equal(body.list.gifts.find((g) => g.name.startsWith('Bedding')).takenBy, 'Grace');
  assert.equal(JSON.stringify(body).includes('KG 11'), false, 'address must stay private');
});

test('unknown list gives 404 with a friendly message', async () => {
  const { status, body } = await client()('/api/lists/nobody-here');
  assert.equal(status, 404);
  assert.match(body.error, /couldn’t find/);
});

test('guest chips in to a fund and the total goes up', async () => {
  const call = client();
  const list = (await call('/api/lists/aline-eric')).body.list;
  const fridge = list.gifts.find((g) => g.name === 'Double-door fridge');
  const { status, body } = await call('/api/lists/aline-eric/contributions', {
    method: 'POST',
    body: { giftId: fridge.id, amount: 25000, name: 'Test Guest', method: 'MTN MoMo', account: '0781234567' },
  });
  assert.equal(status, 201);
  assert.match(body.reference, /^TM-/);
  assert.equal(body.gift.raised, fridge.raised + 25000);
});

test('an item can only be bought once, and costs its real price', async () => {
  const call = client();
  const list = (await call('/api/lists/aline-eric')).body.list;
  const blender = list.gifts.find((g) => g.name === 'Blender');
  const first = await call('/api/lists/aline-eric/contributions', {
    method: 'POST',
    body: { giftId: blender.id, amount: 1, name: 'Diane', method: 'Card', account: '4111111111111111' },
  });
  assert.equal(first.status, 201);
  assert.equal(first.body.amount, 60000, 'server ignores the amount the browser sent for an item');
  const second = await call('/api/lists/aline-eric/contributions', {
    method: 'POST',
    body: { giftId: blender.id, name: 'Someone else', method: 'MTN MoMo', account: '0781234567' },
  });
  assert.equal(second.status, 409);
});

test('bad input is rejected', async () => {
  const call = client();
  const r1 = await call('/api/lists/keza/contributions', {
    method: 'POST', body: { giftId: 'cash', amount: 100, name: 'A', method: 'MTN MoMo', account: '0781234567' },
  });
  assert.equal(r1.status, 400, 'amount below minimum');
  const r2 = await call('/api/lists/keza/contributions', {
    method: 'POST', body: { giftId: 'cash', amount: 5000, name: '', method: 'MTN MoMo', account: '0781234567' },
  });
  assert.equal(r2.status, 400, 'missing name');
  const r3 = await call('/api/lists/keza/contributions', {
    method: 'POST', body: { giftId: 'cash', amount: 5000, name: 'A', method: 'Bitcoin', account: '0781234567' },
  });
  assert.equal(r3.status, 400, 'unknown method');
});

test('a failed payment is reported and not counted', async () => {
  const call = client();
  const before = (await call('/api/lists/keza')).body.list.gifts.find((g) => g.kind === 'fund');
  const r = await call('/api/lists/keza/contributions', {
    method: 'POST', body: { giftId: before.id, amount: 5000, name: 'A', method: 'MTN MoMo', account: '0780000000' },
  });
  assert.equal(r.status, 402);
  const after = (await call('/api/lists/keza')).body.list.gifts.find((g) => g.kind === 'fund');
  assert.equal(after.raised, before.raised);
});

test('creating a list needs an account', async () => {
  const r = await client()('/api/lists', { method: 'POST', body: {} });
  assert.equal(r.status, 401);
});

test('sign up, create a list, see it on the dashboard, say thanks', async () => {
  const call = client();
  const signup = await call('/api/auth/signup', {
    method: 'POST', body: { name: 'Uwase', email: 'uwase@example.com', password: 'a-good-password' },
  });
  assert.equal(signup.status, 201);

  const created = await call('/api/lists', {
    method: 'POST',
    body: {
      type: 'birthday', names: 'Uwase', date: '2027-05-01', city: 'Huye', address: 'Secret street 1',
      gifts: [{ kind: 'item', name: 'Watch', amount: 50000 }, { kind: 'fund', name: 'Study fund', amount: 200000 }],
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.slug, 'uwase');

  const guest = client();
  const fund = created.body.list.gifts.find((g) => g.kind === 'fund');
  await guest('/api/lists/uwase/contributions', {
    method: 'POST', body: { giftId: fund.id, amount: 20000, name: 'Friend', method: 'Airtel Money', account: '0731234567', hideAmount: true },
  });

  const dash = await call('/api/me/dashboard');
  assert.equal(dash.status, 200);
  assert.equal(dash.body.list.address, 'Secret street 1', 'the owner can see their own address');
  assert.equal(dash.body.stats.cashRaised, 20000);
  assert.equal(dash.body.recent[0].amount, null, 'hidden amount stays hidden');

  const thank = await call(`/api/me/contributions/${dash.body.recent[0].id}/thank`, { method: 'POST' });
  assert.equal(thank.status, 200);

  // Someone else can't thank (or see) this list's gifts.
  const other = client();
  await other('/api/auth/login', { method: 'POST', body: { email: 'keza@example.com', password: DEMO_PASSWORD } });
  const sneaky = await other(`/api/me/contributions/${dash.body.recent[0].id}/thank`, { method: 'POST' });
  assert.equal(sneaky.status, 404);
});

test('log in with wrong password fails, right password works, log out ends it', async () => {
  const call = client();
  const wrong = await call('/api/auth/login', { method: 'POST', body: { email: 'aline@example.com', password: 'nope-nope' } });
  assert.equal(wrong.status, 401);
  const right = await call('/api/auth/login', { method: 'POST', body: { email: 'ALINE@example.com', password: DEMO_PASSWORD } });
  assert.equal(right.status, 200);
  assert.equal((await call('/api/auth/me')).body.user.email, 'aline@example.com');
  await call('/api/auth/logout', { method: 'POST' });
  assert.equal((await call('/api/me/dashboard')).status, 401);
});

test('passwords are stored as hashes, not plain text', () => {
  const row = db.prepare("SELECT password_hash FROM users WHERE email = 'aline@example.com'").get();
  assert.notEqual(row.password_hash, DEMO_PASSWORD);
  assert.match(row.password_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
});

test('pretty link serves the registry page; unknown pages get the 404 page', async () => {
  const ok = await fetch(`${base}/aline-eric`);
  assert.equal(ok.status, 200);
  assert.match(await ok.text(), /registry\.js/);
  const missing = await fetch(`${base}/no-such-list`);
  assert.equal(missing.status, 404);
});
