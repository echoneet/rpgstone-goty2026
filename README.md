# RPG Stone GOTY 2026 — Community Vote

The RPG Stone community's Game of the Year 2026 vote. Members sign in with Discord, rank their top 3 games in each
of 25 categories (The Game Awards 2026 categories plus Most Disappointing), and submit one ballot (editable until voting closes). Each submitted
ballot is posted to a Discord channel with the picks censored and one pick revealed at random.

Live site: https://rpgstone-goty2026.echoneet.com (UI in Thai)

## How voting works

- Sign in with Discord. Only signed-in members can see the ballot.
- Each category: pick up to 3 games, drag to reorder. Picks save automatically.
- Voters can add games from the site's catalog (IGDB import). An added game shows only on that voter's own list
  until enough submitted ballots include it, then it joins the shared list.
- Submit once; a submitted ballot can be edited and resubmitted until voting closes (each resubmit posts an updated Discord report).
- Scoring happens only in the database, never in the UI: 1st = 3 pts, 2nd = 2, 3rd = 1; ties go to the game with
  more 1st places. The results query is in [app/README.md](app/README.md#ops-sql).
- Voting is closed by hand (a setting in the database); there is no admin page.

## Stack

SvelteKit (adapter-node) · SQLite via better-sqlite3 and Drizzle · Discord OAuth with Arctic · Discord webhook for
vote posts · Caddy in front, behind Cloudflare.

## Quick start

Needs Node 22.

```sh
cd app
npm install
npm run dev
```

Open http://localhost:5173. Without Discord settings the sign-in page offers a test sign-in (dev only). The database
`app/data/goty.db` is created and seeded on first start. To enable Discord sign-in and the webhook, copy
`app/.env.example` to `app/.env` and follow [app/README.md](app/README.md#discord-setup).

## Scripts (in `app/`)

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `preview` | Develop, build, preview the production build |
| `npm run check` | Type-check with svelte-check |
| `npm run discord:check` | Verify Discord client id/secret and webhook without posting |
| `npm run import:igdb -- --dry-run` | Import the game catalog from IGDB (drop `--dry-run` to write) |
| `npm run backup` | Online SQLite backup, keeps the newest 14 |
| `npm run reset-vote -- <username>` | Delete one voter's ballot so they can vote again (testing) |
| `npm run db:generate` | Generate a Drizzle migration after editing the schema |

## Repository layout

| Path | Contents |
|---|---|
| [app/](app/) | The SvelteKit app ([README](app/README.md)) |
| [app/deploy/](app/deploy/) | systemd units, Caddyfile, server setup and release steps ([README](app/deploy/README.md)) |
| [PLAN.md](PLAN.md) | Product rules and screen decisions (the source of truth for behaviour) |
| [docs/architecture-plan.md](docs/architecture-plan.md) | Original architecture and data model plan |
| [design/](design/) | Wireframes and the TGA 2026 nominee list |
| `index.html` | Early static prototype, kept for reference |

## Deploy

Build on a PC, copy the build to the server, install production packages there, restart the service. Full steps:
[app/deploy/README.md](app/deploy/README.md).

Secrets live only in `.env` files, which git ignores. Never commit them.
