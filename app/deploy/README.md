# Deploy (Vultr 1 vCPU / 1 GB, Ubuntu 24.04)

Build on your PC (building needs more RAM than the live site), copy the result, install only
production packages on the server (better-sqlite3 is a native module, so it must be installed there).

## One-time server setup

```sh
# swap, so npm installs don't run out of memory
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Node 22+ and Caddy
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs build-essential
sudo apt install -y caddy

sudo useradd --system --home /srv/goty --shell /usr/sbin/nologin goty
sudo mkdir -p /srv/goty/app/data /srv/goty/backups && sudo chown -R goty:goty /srv/goty
```

Put the `.env` at `/srv/goty/app/.env` (copy `.env.example`), with at least:

```
PUBLIC_ORIGIN=https://goty-2026.echoneet.com
ORIGIN=https://goty-2026.echoneet.com
ADDRESS_HEADER=X-Forwarded-For
XFF_DEPTH=1
DATABASE_PATH=/srv/goty/app/data/goty.db
DEV_LOGIN=0
DISCORD_CLIENT_ID=...  DISCORD_CLIENT_SECRET=...  DISCORD_WEBHOOK_URL=...
```

Add `<PUBLIC_ORIGIN>/auth/discord/callback` to the Discord app's OAuth2 redirects.

```sh
sudo cp deploy/goty.service deploy/goty-backup.service deploy/goty-backup.timer /etc/systemd/system/
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl daemon-reload && sudo systemctl enable --now goty goty-backup.timer && sudo systemctl reload caddy
```

Copy the nightly files in `/srv/goty/backups` off the box too (e.g. `rsync` from your PC), and keep Vultr snapshots on.

## Each release

On your PC, in `app/`:

```sh
npm ci && npm run build
tar czf goty.tgz build drizzle scripts static package.json package-lock.json
scp goty.tgz <server>:/tmp/
```

On the server:

```sh
cd /srv/goty/app && sudo -u goty tar xzf /tmp/goty.tgz
sudo -u goty npm ci --omit=dev
sudo systemctl restart goty
```

The app applies new DB migrations from `drizzle/` when it starts.

## Game catalog (before voting opens)

With `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` in `.env`, on the server (or on your PC, then copy the DB):

```sh
sudo -u goty npm run import:igdb -- --dry-run   # check the count and sample
sudo -u goty npm run import:igdb
```

Tune `--min-ratings` / `--min-hypes` until the list looks right; hide wrong games with SQL (see app README).
