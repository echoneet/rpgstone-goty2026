# RPG Stone — GOTY Community Vote · Plan

Wireframes: `design/wireframes/` (one `.dc.html` per screen + `canvas.json` with layout and design notes).
Online canvas view: https://claude.ai/artifact/AffAYa1nz9uJZmbAefDrKS
Architecture / stack / data model: [docs/architecture-plan.md](docs/architecture-plan.md)
Status: **Implemented in `app/`** (all 25 categories, share image, IGDB import, migrations, deploy files). IGDB catalog imported 2026-12-05 (664 games). See `app/README.md` and `app/deploy/README.md`. Remaining: set up the server, soft launch. (`index.html` is the early static prototype.)

## Screens

| # | Screen | Who sees it |
|---|--------|-------------|
| 0 | Sign in to vote | Anyone not signed in who opens a vote URL |
| 1 | Category vote page (desktop + mobile) | Signed in, no ballot submitted |
| 2 | All categories (progress, jump, submit) | Signed in, no ballot submitted |
| 3 | Add a game (catalog picker modal) | From the category page |
| 5 | You already voted (read-only ballot) | Signed in, ballot already submitted |

## Layout

- No site header in the voting flow (no logo / home / sign in).
- One sticky orange header: `GOTY 2026 · VOTE` label · ← Previous · **View all categories ▾** · Next → · `Categories done X/8`.
- Under it: segmented progress bar (1 segment per category: done / in progress / empty) and the **category list** (chips with ✓ or pick count) to jump anywhere. Nothing is locked.
- Category page: title + description, **Your top 3** ranking bar, toolbar (search, platform filter, sort), recommended game grid, "+ Add a game" tile, bottom Previous/Next buttons naming the neighbouring categories.
- Game card: cover, pick button, title, developer/publisher, **platform tags**, **release date**, rank badge when picked.

## Categories (assumed, 8)

Game of the Year · Best RPG · Best Action / Adventure · Best Narrative · Best Art Direction · Best Soundtrack · Best Indie · Most Anticipated

## Voting rules

- Each category: rank **3** games (1st, 2nd, 3rd).
- Click a card → fills the next empty slot. Click a picked card → removes it, lower ranks shift up. When 3 are picked, other cards show "Top 3 full".
- **Reorder by drag & drop** (⠿ handle; touch: hold and drag). No up/down buttons.
- Category is **done** when it has 3 picks. A voter may pick only 1 or 2 games; those picks **still count** (1st = 3, 2nd = 2). (Changed 2026-12-05; earlier rule was "fewer than 3 = not counted".)
- Picks save automatically while voting.
- **One ballot per member. Submitted ballot is final** (no editing).

## Scoring (backend only — never shown in the UI)

- 1st = 3 pts, 2nd = 2 pts, 3rd = 1 pt.
- Category total = sum of points across all ballots.
- Tie-break: most 1st-place picks.

## Add a game

- Voters **cannot type new games**; they pick from an admin-prepared RPG Stone game catalog.
- Modal: search, platform filter, multi-select list (title, developer, platforms, release date). Games already in the category are greyed out ("IN LIST").
- **Added games are personal**: only visible on that voter's own list/ballot for that category, tagged "Added by you". (Don't explain this in the UI.)
- **Auto-promote to recommended:** once a voter-added game appears in **submitted** ballots of at least **3 different voters** in a category (any rank), it joins that category's shared recommended list for everyone, after the TGA nominees. No vote counts and no "added by" label are shown. A threshold of 3 keeps one voter's hidden picks from being revealed by the list changing right after they submit. Promotion is per category, never removed, and the threshold is a setting in the DB.

## Access

- Not signed in → redirect to Sign in → back to the category they opened.
- Signed in + ballot submitted → "You already voted" screen.
- Signed in + no ballot → category vote page.
- Sign-in provider: **TBD** ([Provider A] / [Provider B] in wireframes).

## Censored picks (privacy)

- Wherever a submitted ballot is shown (Already voted screen, "Share my picks"): reveal **only one randomly chosen pick per category**; the others show as a black "HIDDEN GAME" bar. Rank numbers stay visible.
- **Discord webhook**: the message posted when someone votes shows only the one revealed game per category, **without its rank**; hidden picks are not shown or counted (changed 2026-12-05 for readability). Layout: one inline field per category (3 per row on desktop), Game of the Year first.
- Choose the revealed pick **on the server**, so hidden names never reach the browser or Discord.

## Decisions (2026-12-05)

- Architecture: see [docs/architecture-plan.md](docs/architecture-plan.md) (copied from the online plan doc; SvelteKit + SQLite/Drizzle + Arctic Discord OAuth + webhook outbox, on a 1 GB VPS).
- Sign in: **Discord** only. Any Discord account can vote (account age ≥ 30 days guard from the arch review).
- Categories + recommended games: from The Game Awards 2026 nominees (Wikipedia, saved in `design/data/tga2026-nominees.md`), plus an extra **Most Disappointing Game** category.
- Voting close: **manual** (flag in the DB). No date shown.
- Game catalog: lives in the **DB** (seeded by import), no admin screen.
- Results: **no admin/results UI** — organizers query the DB directly after voting closes.
- Share my picks: **copyable image** (censored like the Already voted screen).
- Discord webhook: shows only the revealed game per category (no rank, no `████`); message **names the voter**.
- Submit allowed with unfinished categories; partial picks count, empty categories add nothing.
- UI language: **Thai only**.

- Categories: the 23 game categories in [docs/architecture-plan.md](docs/architecture-plan.md#award-categories) + Best Mobile Ongoing Game (added 2026-12-05, after Best Mobile Game; no recommended games) + Most Disappointing Game = **25**. Recommended list per category = its TGA nominees; "+ Add a game" picks from the IGDB-imported catalog.

- Revealed pick: chosen **once at submit** and stored on the ballot; the same pick shows on the Already voted screen, share image and Discord post.
- Most Disappointing Game: **no recommended games** — the list starts empty and voters use "+ Add a game". Same catalog and release window as the other categories.
- Game of the Year is **not required**; any category may be left unfinished.
- No admin page: closing voting, hiding/adding/tagging catalog games and the account-age switch are done with **SQL / small scripts on the server**.
- Top 3 means `picks` stores a rank: primary key (ballot_id, category_id, rank), unique (ballot_id, category_id, game_id). The header shows `X/25`.
- Category order (2026-12-05): grouped by theme: genres → indie → platform & live games → craft awards → Most Disappointing → Game of the Year last. Order lives in `app/src/lib/server/db/categories.ts` and syncs to the DB on start.
- Curated recommended games (2026-12-05): Best Mobile Ongoing Game gets 23 popular live mobile games (Genshin, HSR, RoV, MLBB, Free Fire, PUBG Mobile, …); Best Ongoing Game gets 29 live-service games after its 5 TGA nominees (Marvel Rivals, Valorant, LoL, Destiny 2, …, plus Genshin, HSR, ZZZ, Wuthering Waves, Infinity Nikki). Listed in `seed-data.json` → `curated` with pinned IGDB ids; shown after nominees.

## Open questions

None. Ready to implement.
