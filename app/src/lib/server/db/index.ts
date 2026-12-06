import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { building } from '$app/env';
import * as schema from './schema';
import seedData from './seed-data.json';
import { CATEGORIES } from './categories';

if (fs.existsSync('.env')) process.loadEnvFile('.env');

// `vite build` runs server code to analyse the app: give it a throwaway in-memory DB.
const dbPath = building ? ':memory:' : (process.env.DATABASE_PATH ?? 'data/goty.db');
if (!building) fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('busy_timeout = 5000');

// Schema lives in schema.ts; migrations in drizzle/ (npm run db:generate). Applied on every start.
const migrationsFolder = process.env.MIGRATIONS_DIR ?? 'drizzle';
export const db = drizzle(sqlite, { schema });
baselinePocDb();
migrate(db, { migrationsFolder });

/**
 * A DB made by the POC has the tables of 0000_init but no migration history. Add the indexes the POC
 * lacked and record 0000_init as applied, so its users, ballots and votes are kept.
 */
function baselinePocDb() {
	const has = (name: string) => !!sqlite.prepare('SELECT 1 FROM sqlite_master WHERE name = ?').get(name);
	if (!has('categories')) return; // new DB: migrate() creates everything
	if (has('__drizzle_migrations') && sqlite.prepare('SELECT 1 FROM __drizzle_migrations').get()) return;
	const [init] = readMigrationFiles({ migrationsFolder });
	sqlite.transaction(() => {
		sqlite.exec(`
			CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
			CREATE INDEX IF NOT EXISTS picks_category_game ON picks (category_id, game_id);
			CREATE TABLE IF NOT EXISTS __drizzle_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, hash text NOT NULL, created_at numeric);
		`);
		sqlite
			.prepare('INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)')
			.run(init.hash, init.folderMillis);
	})();
	console.log('DB from the POC: recorded migration 0000_init as applied.');
}

function seed() {
	const insertSetting = sqlite.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
	insertSetting.run('voting_open', '1');
	insertSetting.run('promote_threshold', '3');
	insertSetting.run('min_account_age_days', '30');

	const insertGame = sqlite.prepare(
		'INSERT OR IGNORE INTO games (name, developer, publisher) VALUES (@name, @developer, @publisher)'
	);
	const getCat = sqlite.prepare('SELECT id FROM categories WHERE slug = ?');
	const insertCat = sqlite.prepare(
		'INSERT INTO categories (slug, name, description, sort_order) VALUES (?, ?, ?, ?) RETURNING id'
	);
	const updateCat = sqlite.prepare(
		'UPDATE categories SET name = ?, description = ?, sort_order = ? WHERE id = ?'
	);
	const gameId = sqlite.prepare('SELECT id FROM games WHERE name = ?');
	const insertCg = sqlite.prepare(
		"INSERT OR IGNORE INTO category_games (category_id, game_id, source, sort_order) VALUES (?, ?, 'nominee', ?)"
	);
	const nominees = seedData.nominees as Record<string, string[]>;
	const curated = seedData.curated as unknown as Record<string, { name: string; igdbId: number }[]>;
	const insertCurated = sqlite.prepare('INSERT OR IGNORE INTO games (name, igdb_id) VALUES (?, ?)');
	const curatedId = sqlite.prepare('SELECT id FROM games WHERE igdb_id = ? OR name = ? ORDER BY igdb_id = ? DESC');
	const insertCuratedCg = sqlite.prepare(
		"INSERT OR IGNORE INTO category_games (category_id, game_id, source, sort_order) VALUES (?, ?, 'curated', ?)"
	);

	sqlite.transaction(() => {
		mergeGame('The Legend of Zelda: Ocarina of Time', 'The Legend of Zelda: Ocarina of Time (2026)');

		// Covers imported before the switch to 2x (528×748) images: upgrade them in place.
		sqlite.exec(
			"UPDATE games SET cover_url = replace(cover_url, '/t_cover_big/', '/t_cover_big_2x/') WHERE cover_url LIKE '%/t_cover_big/%'"
		);

		// Nominees are always in the catalog (an IGDB import later fills in covers, dates and platforms).
		for (const g of seedData.games) insertGame.run(g);

		// Names, descriptions and order come from categories.ts on every start.
		// A category's nominees are added only when the category is first created.
		CATEGORIES.forEach((c, order) => {
			const existing = getCat.get(c.slug) as { id: number } | undefined;
			if (existing) {
				updateCat.run(c.name, c.description, order, existing.id);
				return;
			}
			const { id } = insertCat.get(c.slug, c.name, c.description, order) as { id: number };
			(c.nominees ? (nominees[c.nominees] ?? []) : []).forEach((name, i) => {
				const g = gameId.get(name) as { id: number } | undefined;
				if (g) insertCg.run(id, g.id, i);
			});
		});

		// RPG Stone's own recommended games (seed-data.json "curated"), shown after the nominees.
		// Added on every start, so new entries reach existing DBs; an IGDB import fills in their details.
		for (const [slug, list] of Object.entries(curated)) {
			if (slug.startsWith('_')) continue;
			const cat = getCat.get(slug) as { id: number } | undefined;
			if (!cat) continue;
			list.forEach(({ name, igdbId }, i) => {
				insertCurated.run(name, igdbId);
				const g = curatedId.get(igdbId, name, igdbId) as { id: number } | undefined;
				if (g) insertCuratedCg.run(cat.id, g.id, 1000 + i);
			});
		}
	})();
}
seed();

/** Folds a duplicate catalog entry into the one to keep: moves its list entries and votes, then deletes it. */
function mergeGame(oldName: string, keepName: string) {
	const find = sqlite.prepare('SELECT id FROM games WHERE name = ?');
	const old = find.get(oldName) as { id: number } | undefined;
	if (!old) return;
	const keep = find.get(keepName) as { id: number } | undefined;
	if (!keep) {
		sqlite.prepare('UPDATE games SET name = ? WHERE id = ?').run(keepName, old.id);
		return;
	}
	for (const table of ['category_games', 'added_games', 'picks']) {
		sqlite.prepare(`UPDATE OR IGNORE ${table} SET game_id = ? WHERE game_id = ?`).run(keep.id, old.id);
		sqlite.prepare(`DELETE FROM ${table} WHERE game_id = ?`).run(old.id);
	}
	sqlite.prepare('DELETE FROM games WHERE id = ?').run(old.id);
}

export function getSetting(key: string, fallback = ''): string {
	const row = sqlite.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
		| { value: string }
		| undefined;
	return row?.value ?? fallback;
}
