/* Sample data: two demo accounts, two lists and some gifts already given.
   Runs automatically the first time the server starts with an empty database.
   `npm run reset` deletes everything and seeds again. */

const { hashPassword } = require('./lib/auth');
const models = require('./models');
const payments = require('./lib/payments');

const DEMO_PASSWORD = 'tamo-demo-123';

const GUESTS = ['Alice', 'Bosco', 'Claudine', 'Didier', 'Esther', 'Fabrice', 'Gisèle', 'Hervé',
  'Inès', 'Josiane', 'Liliane', 'Moses', 'Nadia', 'Olivier', 'Patrick', 'Rose', 'Sandrine', 'Thierry'];

function daysAgo(n) {
  return new Date(Date.now() - n * 86400000).toISOString().replace('T', ' ').slice(0, 19);
}

function seed(db) {
  const addUser = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
  const aline = addUser.run('Aline & Eric', 'aline@example.com', hashPassword(DEMO_PASSWORD)).lastInsertRowid;
  const keza = addUser.run('Keza', 'keza@example.com', hashPassword(DEMO_PASSWORD)).lastInsertRowid;

  // ----- Wedding -----
  const weddingSlug = models.createList(db, aline, {
    type: 'wedding', names: 'Aline & Eric', headline: null, date: '2027-03-20', city: 'Kigali',
    note: 'Your presence is the best gift. If you’d like to give more, here are a few things for our new home together.',
    address: 'KG 11 Ave, house 24, Kigali',
    gifts: [
      { kind: 'fund', name: 'Honeymoon fund', icon: 'plane', tone: 'gold', amount: 2000000, featured: true },
      { kind: 'group', name: 'Double-door fridge', icon: 'fridge', tone: 'blue', amount: 650000 },
      { kind: 'item', name: 'Dinner set, 24 pieces', icon: 'plate', tone: 'pink', amount: 85000 },
      { kind: 'item', name: 'Blender', icon: 'blender', tone: 'gold', amount: 60000 },
      { kind: 'item', name: 'Bedding set, king size', icon: 'bed', tone: 'blue', amount: 120000 },
      { kind: 'wish', name: 'Help us plant our first garden', icon: 'leaf', tone: 'green', detail: 'A Saturday morning, some seedlings and good company.' },
    ],
  });
  const wedding = db.prepare('SELECT id FROM lists WHERE slug = ?').get(weddingSlug).id;
  db.prepare('UPDATE lists SET verified = 1 WHERE id = ?').run(wedding);
  const wg = Object.fromEntries(db.prepare('SELECT name, id FROM gifts WHERE list_id = ?').all(wedding).map((g) => [g.name, g.id]));

  const give = (listId, giftId, giverName, amount, extra = {}) => models.addContribution(db, {
    listId, giftId, giverName, amount, message: null, hideAmount: 0, method: 'MTN MoMo',
    reference: payments.newReference(), status: 'paid', ...extra,
  });

  // Honeymoon fund: 17 guests x 70,000 + Kevin 50,000 = 1,240,000 from 18 guests
  GUESTS.slice(0, 17).forEach((name, i) => give(wedding, wg['Honeymoon fund'], name, 70000, { createdAt: daysAgo(20 - i) }));
  give(wedding, wg['Honeymoon fund'], 'Kevin', 50000, { createdAt: daysAgo(2), thanked: 1, message: 'Enjoy every minute!' });
  db.prepare("UPDATE contributions SET thanked = 1 WHERE giver_name = 'Kevin'").run();

  // Fridge: 5 x 50,000 + 42,500 = 292,500 from 6 guests
  ['Alice', 'Bosco', 'Esther', 'Moses', 'Rose'].forEach((name, i) => give(wedding, wg['Double-door fridge'], name, 50000, { createdAt: daysAgo(15 - i) }));
  give(wedding, wg['Double-door fridge'], 'Jean-Paul', 42500, {
    hideAmount: 1, message: 'Wishing you a lifetime of full fridges and happy meals together!', createdAt: daysAgo(1),
  });

  give(wedding, wg['Bedding set, king size'], 'Grace', 120000, { delivery: 'delivered', createdAt: daysAgo(8), method: 'Card' });

  // ----- Birthday -----
  const bdaySlug = models.createList(db, keza, {
    type: 'birthday', names: 'Keza', headline: 'Keza turns 25!', date: '2027-01-14', city: 'Kigali',
    note: 'A few things I’d love this year. Thank you for celebrating with me!',
    address: 'KN 5 Rd, apartment 3B, Kigali',
    gifts: [
      { kind: 'item', name: 'Wireless headphones', icon: 'headphones', tone: 'blue', amount: 120000 },
      { kind: 'fund', name: 'Weekend trip to Lake Kivu', icon: 'lake', tone: 'green', amount: 300000 },
      { kind: 'item', name: 'A good cookbook', icon: 'book', tone: 'pink', amount: 25000 },
      { kind: 'wish', name: 'A handwritten letter from you', icon: 'letter', tone: 'gold', detail: 'Wish · free' },
      { kind: 'item', name: 'Two concert tickets', icon: 'ticket', tone: 'pink', amount: 40000 },
    ],
  });
  const bday = db.prepare('SELECT id FROM lists WHERE slug = ?').get(bdaySlug).id;
  const bg = Object.fromEntries(db.prepare('SELECT name, id FROM gifts WHERE list_id = ?').all(bday).map((g) => [g.name, g.id]));

  // Lake Kivu: 8 x 12,000 + 18,000 = 114,000 from 9 friends
  GUESTS.slice(6, 14).forEach((name, i) => give(bday, bg['Weekend trip to Lake Kivu'], name, 12000, { createdAt: daysAgo(10 - i) }));
  give(bday, bg['Weekend trip to Lake Kivu'], 'Ange', 18000, { createdAt: daysAgo(1) });
  give(bday, bg['Two concert tickets'], 'Ange', 40000, { delivery: 'on_its_way', createdAt: daysAgo(3) });

  return { weddingSlug, bdaySlug };
}

function seedIfEmpty(db) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM lists').get();
  if (n === 0) {
    seed(db);
    console.log(`Added sample lists. Demo log-in: aline@example.com / ${DEMO_PASSWORD}`);
  }
}

// `node server/seed.js --reset` wipes the database and seeds it again.
if (require.main === module) {
  const { openDatabase } = require('./db');
  const db = openDatabase();
  if (process.argv.includes('--reset')) {
    db.exec('DELETE FROM contributions; DELETE FROM gifts; DELETE FROM lists; DELETE FROM sessions; DELETE FROM users;');
    console.log('Database cleared.');
  }
  seedIfEmpty(db);
  db.close();
}

module.exports = { seed, seedIfEmpty, DEMO_PASSWORD };
