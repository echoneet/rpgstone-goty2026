// Consistent online backup of the SQLite DB (safe while the app is running).
// Usage: npm run backup -- [dir]   (default: data/backups). Keeps the newest 14 files.
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const dir = process.argv[2] ?? 'data/backups';
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const file = path.join(dir, `goty-${stamp}.db`);

const db = new Database(process.env.DATABASE_PATH ?? 'data/goty.db', { readonly: true });
await db.backup(file);
db.close();
console.log(`Backed up to ${file}`);

const old = fs
	.readdirSync(dir)
	.filter((f) => /^goty-.*\.db$/.test(f))
	.sort()
	.slice(0, -14);
for (const f of old) fs.unlinkSync(path.join(dir, f));
