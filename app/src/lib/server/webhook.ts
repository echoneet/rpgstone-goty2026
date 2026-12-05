import { sqlite } from './db';
import type { SessionUser } from './auth';
import { censoredBallot } from './ballot';

const RANK_LABEL = ['🥇', '🥈', '🥉'];

/** "Best Action / Adventure Game" → "Action / Adventure"; "Game of the Year" stays. */
export const shortName = (name: string) =>
	name.replace(/^Best /, '').replace(/ Game$/, '') || name;

/** Game names go inside Discord markdown; escape its control characters. */
const escapeMd = (s: string) => s.replace(/([\\*_~`|\[\]])/g, '\\$1');

function avatarUrl(user: SessionUser) {
	if (!user.avatar || user.discordId.startsWith('dev:')) return undefined;
	return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png?size=128`;
}

/**
 * Bot picture for vote posts. A path such as /discord-avatar.png means a file in static/,
 * served by this app at PUBLIC_ORIGIN. Discord fetches it, so the origin must be public (not localhost).
 */
function botAvatarUrl() {
	const v = process.env.DISCORD_WEBHOOK_AVATAR_URL;
	if (!v) return undefined;
	if (!v.startsWith('/')) return v;
	const origin = process.env.PUBLIC_ORIGIN;
	if (!origin || /\/\/(localhost|127\.0\.0\.1)/.test(origin)) return undefined;
	return new URL(v, origin).toString();
}

/** Called inside the submit transaction: the vote and its report are saved together. */
export function enqueueVoteReport(ballotId: number, user: SessionUser) {
	const cats = censoredBallot(ballotId).filter((c) => c.slots.length > 0);
	// Game of the Year on top, then the rest in page order.
	cats.sort((a, b) => Number(b.slug === 'game-of-the-year') - Number(a.slug === 'game-of-the-year'));
	const author = `${user.username} ส่งบัตรโหวตแล้ว`.slice(0, 256);

	// One inline field per category (Discord shows 3 per row on desktop, stacked on phones):
	//   Game of the Year
	//   🥉 Grand Theft Auto VI
	//   🔒 ซ่อนอีก 2 เกม
	// Limits: 25 fields, name ≤ 256, value ≤ 1024, all embed text ≤ 6000.
	const fields: { name: string; value: string; inline: boolean }[] = [];
	let size = author.length;
	for (const c of cats.slice(0, 25)) {
		const shown = c.slots.find((s) => s.name);
		const hidden = c.slots.length - (shown ? 1 : 0);
		const value = [
			shown ? `${RANK_LABEL[shown.rank - 1]} ${escapeMd(shown.name!)}` : null,
			hidden ? `🔒 ซ่อนอีก ${hidden} เกม` : null
		]
			.filter(Boolean)
			.join('\n')
			.slice(0, 1024);
		const name = shortName(c.name).slice(0, 256);
		if (size + name.length + value.length > 5900) break;
		size += name.length + value.length;
		fields.push({ name, value, inline: true });
	}
	const payload = {
		// Empty → Discord uses the name/picture set on the webhook itself (channel → Integrations → Webhooks).
		username: process.env.DISCORD_WEBHOOK_NAME || undefined,
		avatar_url: botAvatarUrl(),
		allowed_mentions: { parse: [] },
		embeds: [
			{
				author: { name: author, icon_url: avatarUrl(user) },
				color: 0xf2a66a,
				description: fields.length ? undefined : 'ไม่ได้เลือกเกมในหมวดใดเลย',
				fields,
				timestamp: new Date().toISOString()
			}
		]
	};
	sqlite
		.prepare('INSERT INTO webhook_outbox (ballot_id, payload, next_try_at) VALUES (?, ?, ?)')
		.run(ballotId, JSON.stringify(payload), Date.now());
	queueMicrotask(() => void processOutbox());
}

let running = false;

export async function processOutbox() {
	const url = process.env.DISCORD_WEBHOOK_URL;
	if (!url || running) return;
	running = true;
	try {
		const due = sqlite
			.prepare(
				'SELECT id, payload, attempts FROM webhook_outbox WHERE sent_at IS NULL AND next_try_at <= ? ORDER BY id LIMIT 10'
			)
			.all(Date.now()) as { id: number; payload: string; attempts: number }[];
		for (const job of due) {
			let retryMs: number | null = null;
			let err: string | null = null;
			try {
				const res = await fetch(url, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: job.payload
				});
				if (res.status === 429) {
					const body = (await res.json().catch(() => ({}))) as { retry_after?: number };
					retryMs = Math.ceil((body.retry_after ?? 5) * 1000);
					err = '429 rate limited';
				} else if (!res.ok) {
					err = `${res.status} ${await res.text().catch(() => '')}`.slice(0, 500);
					retryMs = Math.min(60_000 * 2 ** job.attempts, 3600_000);
				}
			} catch (e) {
				err = String(e).slice(0, 500);
				retryMs = Math.min(60_000 * 2 ** job.attempts, 3600_000);
			}
			if (err) {
				sqlite
					.prepare('UPDATE webhook_outbox SET attempts = attempts + 1, next_try_at = ?, last_error = ? WHERE id = ?')
					.run(Date.now() + (retryMs ?? 60_000), err, job.id);
				if (err.startsWith('429')) break;
			} else {
				sqlite.prepare('UPDATE webhook_outbox SET sent_at = ?, last_error = NULL WHERE id = ?').run(Date.now(), job.id);
			}
		}
	} finally {
		running = false;
	}
}

const g = globalThis as { __gotyOutboxTimer?: NodeJS.Timeout };
export function startOutboxWorker() {
	if (g.__gotyOutboxTimer) return;
	g.__gotyOutboxTimer = setInterval(() => void processOutbox(), 10_000);
	g.__gotyOutboxTimer.unref?.();
}
