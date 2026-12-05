// Queues the Discord vote post again for every submitted ballot, in the current format (all picks
// with ranks). The running app's outbox worker sends them within ~10 s, oldest vote first.
// Mirrors enqueueVoteReport in src/lib/server/webhook.ts; keep the two in step.
// Usage: npm run resend-votes            (dry run: prints what would be posted)
//        npm run resend-votes -- --send  (queues the posts)
import fs from 'node:fs';
import Database from 'better-sqlite3';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const send = process.argv.includes('--send');
const db = new Database(process.env.DATABASE_PATH ?? 'data/goty.db');

const shortName = (name) => name.replace(/^Best /, '').replace(/ Game$/, '') || name;
const escapeMd = (s) => s.replace(/([\\*_~`|\[\]])/g, '\\$1');

function botAvatarUrl() {
	const v = process.env.DISCORD_WEBHOOK_AVATAR_URL;
	if (!v) return undefined;
	if (!v.startsWith('/')) return v;
	const origin = process.env.PUBLIC_ORIGIN;
	if (!origin || /\/\/(localhost|127\.0\.0\.1)/.test(origin)) return undefined;
	return new URL(v, origin).toString();
}

const ballots = db
	.prepare(
		`SELECT b.id, b.submitted_at AS submittedAt, u.username, u.avatar, u.discord_id AS discordId
		 FROM ballots b JOIN users u ON u.id = b.user_id
		 WHERE b.submitted_at IS NOT NULL ORDER BY b.submitted_at`
	)
	.all();
const categories = db.prepare('SELECT id, slug, name FROM categories ORDER BY sort_order').all();
const picksOf = db.prepare(
	`SELECT p.category_id AS categoryId, p.rank, g.name FROM picks p JOIN games g ON g.id = p.game_id
	 WHERE p.ballot_id = ? ORDER BY p.rank`
);
const enqueue = db.prepare('INSERT INTO webhook_outbox (ballot_id, payload, next_try_at) VALUES (?, ?, ?)');

const now = Date.now();
db.transaction(() => {
	for (const b of ballots) {
		const picks = picksOf.all(b.id);
		const cats = categories
			.map((c) => ({ ...c, slots: picks.filter((p) => p.categoryId === c.id) }))
			.filter((c) => c.slots.length > 0);
		cats.sort((a, z) => Number(z.slug === 'game-of-the-year') - Number(a.slug === 'game-of-the-year'));
		const author = `${b.username} ส่งบัตรโหวตแล้ว`.slice(0, 256);
		const fields = [];
		let size = author.length + 20;
		for (const c of cats.slice(0, 25)) {
			const value = c.slots
				.map((s) => `${s.rank}. ${escapeMd(s.name)}`)
				.join('\n')
				.slice(0, 1024);
			const name = shortName(c.name).slice(0, 256);
			if (size + name.length + value.length > 5900) break;
			size += name.length + value.length;
			fields.push({ name, value, inline: true });
		}
		const icon =
			b.avatar && !b.discordId.startsWith('dev:')
				? `https://cdn.discordapp.com/avatars/${b.discordId}/${b.avatar}.png?size=128`
				: undefined;
		const payload = {
			username: process.env.DISCORD_WEBHOOK_NAME || undefined,
			avatar_url: botAvatarUrl(),
			allowed_mentions: { parse: [] },
			embeds: [
				{
					author: { name: author, icon_url: icon },
					color: 0xf2a66a,
					description: fields.length ? undefined : 'ไม่ได้เลือกเกมในหมวดใดเลย',
					fields,
					timestamp: new Date(b.submittedAt).toISOString()
				}
			]
		};
		console.log(`${b.username}: ${fields.length} categories, ${picks.length} picks`);
		if (send) enqueue.run(b.id, JSON.stringify(payload), now);
	}
})();
console.log(send ? `Queued ${ballots.length} posts.` : 'Dry run. Add -- --send to queue them.');
