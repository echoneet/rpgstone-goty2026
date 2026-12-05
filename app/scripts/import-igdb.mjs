// Imports the game catalog from IGDB into the games table, and fills covers / dates / platforms /
// developer for games already there (the TGA nominees and curated games seeded by the app).
//
//   npm run import:igdb -- --dry-run          show counts and a sample, write nothing
//   npm run import:igdb                       import / update
//   options: --from 2025-12-01 --to 2026-11-30 --min-ratings 3 --min-hypes 5 --skip-window --skip-nominees
//
// Needs TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET in .env (https://dev.twitch.tv/console/apps, any redirect URL).
// Run the app once first so the DB and its tables exist. Safe to run again: it updates by igdb_id,
// never deletes, and never un-hides a game you hid. Games you hide stay hidden.
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import Database from 'better-sqlite3';

if (fs.existsSync('.env')) process.loadEnvFile('.env');

const { values: opt } = parseArgs({
	options: {
		'dry-run': { type: 'boolean', default: false },
		from: { type: 'string', default: '2025-12-01' },
		to: { type: 'string', default: '2026-11-30' }, // inclusive
		'min-ratings': { type: 'string', default: '3' },
		'min-hypes': { type: 'string', default: '5' },
		'skip-window': { type: 'boolean', default: false },
		'skip-nominees': { type: 'boolean', default: false }
	}
});

const { TWITCH_CLIENT_ID: clientId, TWITCH_CLIENT_SECRET: clientSecret } = process.env;
if (!clientId || !clientSecret) {
	console.error('Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET in .env (https://dev.twitch.tv/console/apps).');
	process.exit(1);
}

// IGDB platform name → label shown on the site. VR platforms are included so the VR / AR category has games.
const PLATFORMS = {
	'PC (Microsoft Windows)': 'PC',
	'PlayStation 4': 'PS4',
	'PlayStation 5': 'PS5',
	'Xbox One': 'Xbox One',
	'Xbox Series X|S': 'Xbox Series',
	'Nintendo Switch': 'Switch',
	'Nintendo Switch 2': 'Switch 2',
	Android: 'Android',
	iOS: 'iOS',
	'Meta Quest 2': 'Meta Quest',
	'Meta Quest 3': 'Meta Quest',
	'PlayStation VR2': 'PS VR2',
	SteamVR: 'SteamVR'
};
// Nominees whose TGA name differs from IGDB's: our name → IGDB game id.
const IGDB_IDS = {
	'Final Fantasy XIV': 386, // "Final Fantasy XIV Online" (2013 relaunch)
	'Crimson Desert': 125633, // "Crimson Desert Enhanced"
	'Helldivers II': 250616, // "Helldivers 2"
	'Neverness to Everness': 308535 // "NTE: Neverness to Everness"
};
// Games in the window that fall below --min-ratings / --min-hypes but should be in the catalog anyway.
const ALWAYS_INCLUDE = [
	358537 // Village in the Shade (2026-07-30, few IGDB ratings/hypes)
];
// IGDB game_type: 0 main game, 4 standalone expansion, 8 remake, 9 remaster, 10 expanded game.
const GAME_TYPES = '(0,4,8,9,10)';

// ---- IGDB client (4 requests/second limit) ----
const tokenRes = await fetch(
	`https://id.twitch.tv/oauth2/token?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`,
	{ method: 'POST' }
);
if (!tokenRes.ok) {
	console.error('Twitch token request failed:', tokenRes.status, await tokenRes.text());
	process.exit(1);
}
const { access_token: token } = await tokenRes.json();

let last = 0;
async function igdb(endpoint, body) {
	for (let attempt = 0; ; attempt++) {
		const wait = last + 300 - Date.now();
		if (wait > 0) await new Promise((r) => setTimeout(r, wait));
		last = Date.now();
		const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
			method: 'POST',
			headers: { 'Client-ID': clientId, Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain' },
			body
		});
		if (res.status === 429 && attempt < 5) {
			await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
			continue;
		}
		if (!res.ok) throw new Error(`IGDB ${endpoint} ${res.status}: ${await res.text()}`);
		return res.json();
	}
}

const GAME_FIELDS = `fields name, first_release_date, game_type, total_rating_count, hypes,
	cover.image_id, platforms.name, involved_companies.company.name,
	involved_companies.developer, involved_companies.publisher;`;

// ---- platforms ----
const names = Object.keys(PLATFORMS);
const plats = await igdb(
	'platforms',
	`fields id, name; where name = (${names.map((n) => JSON.stringify(n)).join(',')}); limit 50;`
);
const missing = names.filter((n) => !plats.some((p) => p.name === n));
if (missing.length) console.warn('IGDB platforms not found (skipped):', missing.join(', '));
const platformIds = plats.map((p) => p.id);

// ---- helpers ----
const day = (s) => Math.floor(Date.parse(`${s}T00:00:00Z`) / 1000);
const toRow = (g) => {
	const companies = g.involved_companies ?? [];
	const pick = (role) => companies.filter((c) => c[role]).map((c) => c.company?.name).filter(Boolean)[0] ?? null;
	const labels = [...new Set((g.platforms ?? []).map((p) => PLATFORMS[p.name]).filter(Boolean))];
	return {
		igdbId: g.id,
		name: g.name.trim(),
		developer: pick('developer'),
		publisher: pick('publisher'),
		coverUrl: g.cover?.image_id
			? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${g.cover.image_id}.jpg`
			: null,
		releaseDate: g.first_release_date
			? new Date(g.first_release_date * 1000).toISOString().slice(0, 10)
			: null,
		platforms: labels.length ? JSON.stringify(labels) : null
	};
};
const norm = (s) =>
	s
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[™®©:'’\-–—.,!?]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

// ---- 1. games released in the window ----
const fetched = [];
if (!opt['skip-window']) {
	const where = `where first_release_date >= ${day(opt.from)} & first_release_date < ${day(opt.to) + 86400}
		& platforms = (${platformIds.join(',')}) & game_type = ${GAME_TYPES}
		& (total_rating_count >= ${Number(opt['min-ratings'])} | hypes >= ${Number(opt['min-hypes'])});`;
	for (let offset = 0; ; offset += 500) {
		const page = await igdb('games', `${GAME_FIELDS} ${where} sort first_release_date asc; limit 500; offset ${offset};`);
		fetched.push(...page);
		process.stdout.write(`\rwindow: ${fetched.length} games`);
		if (page.length < 500) break;
	}
	console.log();
	const have = new Set(fetched.map((g) => g.id));
	const extra = ALWAYS_INCLUDE.filter((id) => !have.has(id));
	if (extra.length) fetched.push(...(await igdb('games', `${GAME_FIELDS} where id = (${extra.join(',')}); limit 500;`)));
}

// ---- 2. games already in the DB without IGDB data (nominees, incl. older live games) ----
const db = new Database(process.env.DATABASE_PATH ?? 'data/goty.db');
db.pragma('busy_timeout = 5000');
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'games'").get()) {
	console.error('No games table. Start the app once (npm run dev) so it creates the DB, then run this again.');
	process.exit(1);
}
const unmatched = [];
if (!opt['skip-nominees']) {
	// Nominees (no IGDB id yet) and curated games (IGDB id pinned in seed-data.json, no details yet).
	const local = db
		.prepare('SELECT id, name, igdb_id AS igdbId FROM games WHERE igdb_id IS NULL OR cover_url IS NULL')
		.all();
	for (const [i, g] of local.entries()) {
		process.stdout.write(`\rnominees / curated: ${i + 1}/${local.length}`);
		const pinned = g.igdbId ?? IGDB_IDS[g.name];
		const hits = pinned
			? await igdb('games', `${GAME_FIELDS} where id = ${pinned};`)
			: await igdb('games', `search ${JSON.stringify(g.name)}; ${GAME_FIELDS} limit 10;`);
		const exact = pinned ? hits : hits.filter((h) => norm(h.name) === norm(g.name));
		// Prefer the main game / remake over ports and bundles, then the most rated.
		const best = (exact.length ? exact : [])
			.sort((a, b) => (a.game_type === 0 ? -1 : 0) - (b.game_type === 0 ? -1 : 0) || (b.total_rating_count ?? 0) - (a.total_rating_count ?? 0))[0];
		if (best) fetched.push({ ...best, _localId: g.id, _localName: g.name });
		else unmatched.push(g.name);
	}
	console.log();
}

// ---- write ----
// Nominee matches first, so a nominee claims its IGDB id before the same game arrives from the window
// list under IGDB's spelling (which would otherwise be added as a second, separate game).
const rows = fetched
	.map((g) => ({ ...toRow(g), localId: g._localId ?? null, localName: g._localName ?? null }))
	.sort((a, b) => (b.localId ? 1 : 0) - (a.localId ? 1 : 0));
const byIgdb = db.prepare('SELECT id FROM games WHERE igdb_id = ?');
const byName = db.prepare('SELECT id, igdb_id AS igdbId FROM games WHERE name = ? COLLATE NOCASE');
const update = db.prepare(
	`UPDATE games SET igdb_id = @igdbId, developer = COALESCE(@developer, developer),
	 publisher = COALESCE(@publisher, publisher), cover_url = COALESCE(@coverUrl, cover_url),
	 release_date = COALESCE(@releaseDate, release_date), platforms = COALESCE(@platforms, platforms)
	 WHERE id = @id`
);
const insert = db.prepare(
	`INSERT INTO games (igdb_id, name, developer, publisher, cover_url, release_date, platforms)
	 VALUES (@igdbId, @name, @developer, @publisher, @coverUrl, @releaseDate, @platforms)`
);

let added = 0;
let updated = 0;
const seen = new Set();
const run = db.transaction(() => {
	for (const r of rows) {
		if (seen.has(r.igdbId)) continue;
		seen.add(r.igdbId);
		const existing = byIgdb.get(r.igdbId);
		if (existing) {
			update.run({ ...r, id: existing.id });
			updated++;
			continue;
		}
		// Seeded nominee: keep our (TGA) spelling of the name, attach the IGDB data.
		const local = r.localId ? { id: r.localId } : byName.get(r.name);
		if (local && !local.igdbId) {
			update.run({ ...r, id: local.id });
			updated++;
			continue;
		}
		// Different game with the same name already in the list → add the year to tell them apart.
		const name = local ? `${r.name} (${r.releaseDate?.slice(0, 4) ?? r.igdbId})` : r.name;
		if (byName.get(name)) continue;
		insert.run({ ...r, name });
		added++;
	}
});

if (opt['dry-run']) {
	console.log(`Dry run: ${rows.length} IGDB games fetched. Sample:`);
	for (const r of rows.slice(0, 15)) console.log(`  ${r.releaseDate}  ${r.name}  [${r.platforms ?? '-'}]  ${r.developer ?? ''}`);
} else {
	run();
	const total = db.prepare('SELECT COUNT(*) AS n FROM games WHERE hidden = 0').get().n;
	console.log(`Added ${added}, updated ${updated}. Catalog now has ${total} visible games.`);
}
if (unmatched.length) {
	console.log(`\nNo exact IGDB match for ${unmatched.length} games (kept as they are; fix the name or set igdb_id by hand):`);
	for (const n of unmatched) console.log(`  - ${n}`);
}
