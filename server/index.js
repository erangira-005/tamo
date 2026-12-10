/* Starts the tamo server: `npm start` (or `npm run dev` to restart on changes). */

const { openDatabase, DB_FILE } = require('./db');
const { createApp } = require('./app');
const { seedIfEmpty } = require('./seed');

const PORT = Number(process.env.PORT) || 3000;

const db = openDatabase();
seedIfEmpty(db); // first run: add the sample lists so there's something to see

const app = createApp(db);
const server = app.listen(PORT, () => {
  console.log(`tamo is running at http://localhost:${PORT}`);
  console.log(`database: ${DB_FILE}`);
});

// Close the database cleanly when the server is stopped (Ctrl+C or a redeploy).
function shutdown() {
  server.close(() => { db.close(); process.exit(0); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
