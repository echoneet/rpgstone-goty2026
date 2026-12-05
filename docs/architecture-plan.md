# RPG Stone GOTY 2026 voting site: plan

Source: copied from the plan doc https://claude.ai/artifact/1SEW4L3bmSLAwDFLik2ooY on 2026-12-05 (doc rev 22). This file is now the working copy.

> Later decisions in [`../PLAN.md`](../PLAN.md) (voting UI, top-3 ranking, censored picks, no admin page, Thai UI, …) override this document where they differ.

## Summary

RPG Stone members sign in with Discord, pick one game per category from a curated list of games released Dec 2025 to Nov 2026, and submit once. Each submitted ballot posts a report to a Discord channel through a webhook. The site is one small Node app with a SQLite file behind Caddy, which fits the Vultr 1 vCPU / 1 GB / 25 GB box with room to spare. Design and extra features come after this plan is approved.

### Decisions (Echoneet, Dec 5, 2026)

- Release rule: first release between Dec 1, 2025 and Nov 30, 2026 on any listed platform.
- Best Ongoing Game, Best Community Support and Best Esports Game stay on the ballot and accept older games.
- The Discord report shows the voter and all their picks.
- Any Discord account can vote.
- A ballot is final once submitted; no edits.
- Voting has no fixed end date. Echoneet closes it manually from the admin page.
- Domain rpgstone-goty2026.echoneet.com gets added later; the site runs on the server's IP until then.

## Award categories

The ballot has 23 game categories taken from [The Game Awards 2026](https://en.wikipedia.org/wiki/The_Game_Awards_2026), which lists 31. Eight are left out because they vote on people, media, mods or unreleased games, or because the whole site already is the public vote.

| # | Category | On our ballot | Note |
|---|---|---|---|
| 1 | Game of the Year | Yes | Last on the page, after all genre picks |
| 2 | Best Game Direction | Yes | |
| 3 | Best Narrative | Yes | |
| 4 | Best Art Direction | Yes | |
| 5 | Best Score and Music | Yes | |
| 6 | Best Audio Design | Yes | |
| 7 | Games for Impact | Yes | |
| 8 | Best Independent Game | Yes | List filtered to games tagged indie |
| 9 | Best Debut Indie Game | Yes | Manual list: a studio's first game |
| 10 | Best Ongoing Game | Yes | Own list: live games of any release year |
| 11 | Best Community Support | Yes | Own list: live games of any release year |
| 12 | Best Mobile Game | Yes | List filtered to Android and iOS |
| 13 | Best VR / AR Game | Yes | Needs VR platforms added to the list |
| 14 | Best Action Game | Yes | Genre filter |
| 15 | Best Action / Adventure Game | Yes | Genre filter |
| 16 | Best Role Playing Game | Yes | Genre filter |
| 17 | Best Fighting Game | Yes | Genre filter |
| 18 | Best Family Game | Yes | Manual tag |
| 19 | Best Sim / Strategy Game | Yes | Genre filter |
| 20 | Best Sports / Racing Game | Yes | Genre filter |
| 21 | Best Multiplayer Game | Yes | Game-mode filter |
| 22 | Best Esports Game | Yes | Own list: esports titles of any release year |
| 23 | Innovation in Accessibility | Yes | Full list, no filter |
| – | Best Performance | No | Performance category |
| – | Players' Voice | No | Our whole vote is the players' voice |
| – | Most Anticipated Game | No | Unreleased games |
| – | Best User Creation | No | Mods and user content, not games |
| – | Best Adaptation | No | Film and TV |
| – | Best Esports Athlete | No | People |
| – | Best Esports Team | No | Teams |
| – | Content Creator of the Year | No | People |

Every category except Game of the Year shows a filtered subset of the master list, so a voter never scrolls 1,000 games. Each category also has search, and a voter may skip any category except Game of the Year.

VR / AR needs Meta Quest, PS VR2 and SteamVR games, which are outside the six platforms you listed. If you keep this category, those platforms join the list for it only.

## Eligible game list

A game is eligible if its first release on any listed platform falls between Dec 1, 2025 and Nov 30, 2026. Best Ongoing Game, Best Community Support and Best Esports Game are the exception: each has its own hand-picked list of games from any release year that were active during that window.

**Platforms:** PC (Windows), Android, iOS, PlayStation 4 and 5, Xbox One and Series X|S, Nintendo Switch and Switch 2.

**Rule details**

- Date = the game's first release anywhere, so a 2024 PC game ported to Switch in 2026 is not eligible.
- Remasters and remakes count as new games (TGA nominated a Zelda: Ocarina of Time remake for GOTY).
- DLC, expansions, early access and re-releases without changes are left out. An early access game counts in the year of its 1.0 release.

**How the list is built**

1. Pull candidates from the [IGDB API](https://api-docs.igdb.com/), which is free with a Twitch developer account and allows 4 requests per second ([source](https://docs.rs/crate/igdb-atlas/latest/source/README.md)). Query games whose first release date falls in the window on the listed platforms. Platform ids are looked up once from IGDB's platforms endpoint.
2. Keep only main games and remakes, and drop entries with very low follower or rating counts so shovelware does not flood the list. The cutoff gets tuned once we see the raw count.
3. Save each game's name, cover image URL, platforms, genres, game modes and release date into our own database. The site never calls IGDB while people vote.
4. An admin page lets you add a missing game, hide a wrong one, and set manual tags (indie, debut indie, family, impact).
5. Freeze the list when voting opens.

The import runs as a script from your own PC or the server, once plus top-ups. Expect roughly 500 to 1,500 games before the popularity cutoff; the real number comes from the first import.

## Discord sign-in and one vote per user

Voters sign in with Discord OAuth2, and the database allows one ballot per Discord user id. The site never sees passwords.

1. Voter clicks "Sign in with Discord" and approves the `identify` scope (username, avatar, user id).
2. Discord redirects back with a code; the server swaps it for the user's id and name, then drops the Discord token.
3. The server sets a signed session cookie (HttpOnly, Secure, SameSite=Lax).
4. On submit, the ballot row is saved with a unique constraint on the Discord user id, so a second ballot fails even if two tabs submit at once.

Any Discord account can vote, and a ballot is final once submitted. Two light guards that don't restrict who votes slow down alt accounts:

- Account age: reject Discord accounts younger than 30 days. The age is read from the user id, so no extra scope is needed. Echoneet can turn this off.
- Rate limit sign-ins per IP to slow down scripted attempts.

**Setup you will do later:** create an application in the Discord Developer Portal, copy its client id and secret into the server's settings, and add the site's callback URL.

## Discord vote report

After each ballot is saved, the server posts one embed to a Discord channel through a channel webhook. No bot account is needed.

The post shows the voter's Discord name and avatar, their Game of the Year pick at the top, and every other pick as a field list. A full 23-category ballot fits in one embed, since Discord allows 25 fields.

**How it is sent**

- The vote is saved first, and the Discord post goes into a small outbox table. A worker sends it and retries on failure, so a Discord outage never loses a vote.
- Discord rate-limits webhooks. If it answers 429, the worker waits the time Discord asks for and tries again. A rush of votes just posts a little later.
- The webhook URL is kept secret in server settings, since anyone holding it can post to the channel.
- An optional daily summary post (full standings per category) can come later as a minor feature.

## Tech stack

One Node.js app built with SvelteKit, storing data in SQLite, served by Caddy. Together they idle around 100 to 150 MB of RAM, so the 1 GB box has plenty of headroom for a community vote.

| Part | Choice | Why it fits 1 vCPU / 1 GB / 25 GB |
|---|---|---|
| Web app | SvelteKit (Node adapter), TypeScript | Pages and API in one small process; server-rendered pages work on slow phones |
| Database | SQLite in WAL mode, via Drizzle ORM | A single file, no database server eating RAM; handles thousands of votes per minute |
| Sessions and OAuth | Arctic (OAuth helper) + signed cookies | No extra service such as Redis |
| Web server and HTTPS | Caddy | Free automatic HTTPS certificates, about 30 MB RAM |
| Process manager | systemd | Restarts the app on crash or reboot; already on the server |
| OS | Ubuntu 24.04 LTS + 1 GB swap file | Swap keeps installs and updates from running out of memory |
| Backups | Nightly SQLite backup copied off the box, plus Vultr snapshots | Votes survive a broken server |

**Build off the server.** Building the app can use more memory than the live site, so builds run on your PC or GitHub Actions and only the finished app is copied to the server.

**Alternatives considered:** Next.js works but uses more RAM, and PostgreSQL or MySQL adds a second always-on process. Neither is needed at this scale.

## Data model

Eight tables in one SQLite file. A ballot belongs to one user, and each ballot has at most one pick per category.

| Table | Key columns | Notes |
|---|---|---|
| users | id, discord_id (unique), username, avatar, created_at | One row per Discord account that signs in |
| games | id, igdb_id (unique), name, cover_url, release_date, platforms, genres, modes, hidden | Master eligible list from IGDB plus manual edits |
| game_tags | game_id, tag | Manual tags: indie, debut_indie, family, impact, vr |
| categories | id, slug, name, sort_order, filter_rule, required | 23 rows; filter_rule decides which games show |
| ballots | id, user_id (unique), submitted_at, updated_at, ip_hash | The unique user_id is what enforces one vote |
| picks | ballot_id, category_id, game_id | Primary key (ballot_id, category_id) |
| webhook_outbox | id, ballot_id, payload, attempts, next_try_at, sent_at | Queue for Discord posts with retries |

An eighth table, settings, holds the voting open/closed switch the admin page flips. Secrets such as the Discord client secret and the webhook URL live in an environment file on the server, not in the database. Results are counted with one query over `picks` grouped by category and game.

## Milestones

Six steps, each ending in something you can check. Design and minor features start after step 6. Voting opens when step 6 is done and stays open until Echoneet closes it.

1. **Plan approved.** Decisions above recorded; repository created.
2. **Game list.** IGDB import script, popularity cutoff tuned, admin page to add, hide and tag games. Check: you review the list and fix gaps.
3. **Voting core.** Discord sign-in, plain ballot page with 23 categories and search, one final ballot per account, admin switch to open and close voting. Check: vote twice with one account and see the second refused.
4. **Discord report.** Webhook outbox and worker, post showing the voter and all picks. Check: a test vote shows up in a test channel.
5. **Server setup.** Vultr box with Ubuntu, swap, Caddy, systemd, backups, HTTPS. Check: site loads on the server. Domain rpgstone-goty2026.echoneet.com is added later and Caddy fetches its certificate then.
6. **Soft launch.** A few RPG Stone members vote on the live site, then the full announcement.
