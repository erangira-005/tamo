-- tamo database schema
-- A table is like a spreadsheet: each row is one thing, each column one fact about it.
-- "REFERENCES" links a row to a row in another table (a gift belongs to a list).

PRAGMA foreign_keys = ON;

-- People who make lists (celebrants). Guests don't need an account.
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,           -- never the password itself
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Who is logged in. The browser keeps the token in a cookie.
CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT    PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TEXT    NOT NULL
);

-- One wedding registry or birthday wishlist.
CREATE TABLE IF NOT EXISTS lists (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  slug        TEXT    NOT NULL UNIQUE,      -- the part of the link: tamo.link/aline-eric
  type        TEXT    NOT NULL CHECK (type IN ('wedding', 'birthday')),
  names       TEXT    NOT NULL,             -- "Aline & Eric" or "Keza"
  headline    TEXT,                         -- "Keza turns 25!"
  event_date  TEXT    NOT NULL,             -- YYYY-MM-DD
  city        TEXT,
  note        TEXT,
  address     TEXT,                         -- private: never sent to guests
  verified    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- What's on a list. kind: item (bought and delivered), group (shared item),
-- fund (cash goal) or wish (a favour, free).
CREATE TABLE IF NOT EXISTS gifts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  list_id     INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  kind        TEXT    NOT NULL CHECK (kind IN ('item', 'group', 'fund', 'wish')),
  name        TEXT    NOT NULL,
  icon        TEXT    NOT NULL DEFAULT 'gift',
  tone        TEXT    NOT NULL DEFAULT 'pink',
  price       INTEGER,                      -- item / group: price in RWF
  goal        INTEGER,                      -- fund: target in RWF
  detail      TEXT,
  featured    INTEGER NOT NULL DEFAULT 0,
  position    INTEGER NOT NULL DEFAULT 0
);

-- Every gift a guest gives: money, an item, or an offer to grant a wish.
-- "raised" and "taken" are worked out from these rows, never stored twice.
CREATE TABLE IF NOT EXISTS contributions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  list_id      INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  gift_id      INTEGER REFERENCES gifts(id) ON DELETE SET NULL,  -- NULL = plain money gift
  giver_name   TEXT    NOT NULL,
  amount       INTEGER NOT NULL DEFAULT 0,                     -- 0 for a wish offer
  message      TEXT,
  hide_amount  INTEGER NOT NULL DEFAULT 0,
  method       TEXT,                                           -- MTN MoMo, Airtel Money, Card
  reference    TEXT    NOT NULL UNIQUE,
  status       TEXT    NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'paid', 'failed')),
  delivery     TEXT,                                           -- items: ordered, on_its_way, delivered
  thanked      INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_gifts_list ON gifts(list_id);
CREATE INDEX IF NOT EXISTS idx_contrib_list ON contributions(list_id);
CREATE INDEX IF NOT EXISTS idx_contrib_gift ON contributions(gift_id);
CREATE INDEX IF NOT EXISTS idx_lists_user ON lists(user_id);
