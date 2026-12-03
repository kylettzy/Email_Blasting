const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const env = require('../backend/node_modules/dotenv').parse(fs.readFileSync(path.join(root, 'backend/.env')));
const sqlite = require('../backend/node_modules/sqlite3');
const source = path.resolve(root, 'backend', process.env.DATABASE_PATH || env.DATABASE_PATH || 'email_marketing.db');
const destination = path.join(root, 'backups', `email-marketing-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
if (!fs.existsSync(source)) throw new Error('Database does not exist yet. Start the app first.');
fs.mkdirSync(path.dirname(destination), { recursive: true });
const db = new sqlite.Database(source, sqlite.OPEN_READWRITE, error => {
  if (error) throw error;
  db.configure('busyTimeout', 10000);
  db.run('VACUUM INTO ?', [destination], error => {
    db.close();
    if (error) { console.error('Backup failed:', error.message); process.exitCode = 1; }
    else console.log(`Database backup created: ${destination}`);
  });
});
