/* Opens the SQLite database and creates the tables if they don't exist yet.
   SQLite keeps the whole database in one file (data/tamo.db by default).
   We use node:sqlite, which is built into Node.js, so there's nothing to install. */

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = process.env.DATABASE_FILE || path.join(__dirname, '..', 'data', 'tamo.db');

function openDatabase(file = DB_FILE) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');   // faster, safer writes
  db.exec('PRAGMA foreign_keys = ON;');    // enforce the REFERENCES links between tables
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

  /**
   * Wraps a function so all its database changes happen together or not at all.
   *   const save = db.transaction(() => { ...several inserts... });
   *   save();
   */
  db.transaction = (fn) => (...args) => {
    db.exec('BEGIN');
    try {
      const result = fn(...args);
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };

  return db;
}

module.exports = { openDatabase, DB_FILE };
