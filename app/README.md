# GOTY 2026 vote — app

SvelteKit + SQLite (better-sqlite3, Drizzle schema + migrations) + Arctic Discord OAuth. All 25 categories.
Server setup and releases: [deploy/README.md](deploy/README.md).

## Run locally

```
npm install
npm run dev
```

Open http://localhost:5173. Without Discord settings, the sign-in page shows a **test sign-in** (type any name) — only in `vite dev` or with `DEV_LOGIN=1`.

Copy `.env.example` to `.env` to enable Discord sign-in and the webhook. The DB file is `data/goty.db` (created and seeded on first start; delete it to reset).

## Discord setup

1. https://discord.com/developers/applications → **New Application** (e.g. "RPG Stone GOTY").
2. **OAuth2** page: copy **Client ID**, **Reset Secret** → copy **Client Secret**. Under **Redirects** add
   `http://localhost:5173/auth/discord/callback` (and later `https://rpgstone-goty2026.echoneet.com/auth/discord/callback`).
3. In the Discord server: channel **Edit Channel → Integrations → Webhooks → New Webhook** → **Copy Webhook URL**.
   Use a private test channel first.
4. Copy `.env.example` to `.env`, fill `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_WEBHOOK_URL`, and set
   `PUBLIC_ORIGIN` to the site's origin. Restart `npm run dev`.
5. `npm run discord:check` — verifies the id/secret and webhook without posting anything.

Secrets stay in `.env` (git-ignored). The test sign-in form keeps showing under `npm run dev`; it is off in the production build unless `DEV_LOGIN=1`.

## What it covers

- Sign-in gate → back to the category; Discord OAuth (`identify`), account age guard (`settings.min_account_age_days`)
- Top 3 ranking: click to pick, ✕ / click again to remove, drag ⠿ to reorder (mouse + touch), autosave
- Search + sort; platform filter appears once games have platform data (IGDB import)
- Add a game from the catalog (personal, "เพิ่มโดยคุณ"); auto-promote at `settings.promote_threshold` submitted voters
- Submit, then edit + resubmit while voting is open (ballots.editing flag); "คุณโหวตไปแล้ว" screen gets only the revealed name from the server
- Discord webhook outbox (`DISCORD_WEBHOOK_URL`), retries + 429 handling; censored with ████ and names the voter; kept within Discord's embed limits
- 25 categories; catalog for "เพิ่มเกม" loads on demand (`/api/catalog`)
- "Share my picks": copy / save a PNG of the censored ballot, drawn in the browser
- Sign-in rate limit: 10 attempts / 10 min per IP
- IGDB import: `npm run import:igdb -- --dry-run`, then without `--dry-run` (needs `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET`)
- DB backup: `npm run backup` (online, safe while running; keeps 14)

## DB schema changes

Edit `src/lib/server/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`. The app applies
pending migrations on start. A DB made by the POC is upgraded in place (its votes are kept).

## Ops (SQL)

```sql
UPDATE settings SET value = '0' WHERE key = 'voting_open';        -- close voting
UPDATE settings SET value = '0' WHERE key = 'min_account_age_days'; -- turn off age guard
UPDATE games SET hidden = 1 WHERE name = '...';                   -- hide a game

-- results: 1st = 3, 2nd = 2, 3rd = 1 pts from submitted ballots (1 or 2 picks count too); tie-break = most 1st places
SELECT c.name AS category, g.name AS game, SUM(4 - p.rank) AS points, SUM(p.rank = 1) AS firsts
FROM picks p JOIN ballots b ON b.id = p.ballot_id AND b.submitted_at IS NOT NULL
JOIN categories c ON c.id = p.category_id JOIN games g ON g.id = p.game_id
GROUP BY c.id, g.id ORDER BY c.sort_order, points DESC, firsts DESC;
```

