import { sqlite, getSetting } from './db';
import type { SessionUser } from './auth';
import { enqueueVoteReport } from './webhook';

export type Category = { id: number; slug: string; name: string; description: string; sortOrder: number };
export type Game = {
	id: number;
	name: string;
	developer: string | null;
	publisher: string | null;
	coverUrl: string | null;
	releaseDate: string | null;
	platforms: string[];
};
export type ListGame = Game & { addedByMe: boolean };

type GameRow = Omit<Game, 'platforms'> & { platforms: string | null };
const toGame = (r: GameRow): Game => ({ ...r, platforms: r.platforms ? JSON.parse(r.platforms) : [] });
const GAME_COLS = `g.id, g.name, g.developer, g.publisher, g.cover_url AS coverUrl,
	g.release_date AS releaseDate, g.platforms`;

export const votingOpen = () => getSetting('voting_open', '1') === '1';

export function listCategories(): Category[] {
	return sqlite
		.prepare('SELECT id, slug, name, description, sort_order AS sortOrder FROM categories ORDER BY sort_order')
		.all() as Category[];
}

export function getBallot(userId: number) {
	const row = sqlite
		.prepare('SELECT id, submitted_at AS submittedAt, editing FROM ballots WHERE user_id = ?')
		.get(userId) as { id: number; submittedAt: number | null; editing: number } | undefined;
	return row && { ...row, editing: row.editing === 1 };
}

/** Submitted and not reopened for edits: the voter sees the read-only "already voted" screen. */
export function isLocked(userId: number) {
	const b = getBallot(userId);
	return !!b?.submittedAt && !b.editing;
}

function ensureBallot(userId: number): number {
	const row = sqlite
		.prepare(
			`INSERT INTO ballots (user_id, updated_at) VALUES (?, ?)
			 ON CONFLICT(user_id) DO UPDATE SET updated_at = excluded.updated_at RETURNING id`
		)
		.get(userId, Date.now()) as { id: number };
	return row.id;
}

/** Recommended list (nominees, then promoted) followed by this voter's own added games. */
export function categoryGames(userId: number, categoryId: number): ListGame[] {
	const shared = sqlite
		.prepare(
			`SELECT ${GAME_COLS} FROM category_games cg JOIN games g ON g.id = cg.game_id
			 WHERE cg.category_id = ? AND g.hidden = 0
			 ORDER BY CASE cg.source WHEN 'nominee' THEN 0 WHEN 'curated' THEN 1 ELSE 2 END, cg.sort_order, g.name`
		)
		.all(categoryId) as GameRow[];
	const mine = sqlite
		.prepare(
			`SELECT ${GAME_COLS} FROM added_games a JOIN games g ON g.id = a.game_id
			 WHERE a.user_id = ? AND a.category_id = ? AND g.hidden = 0
			   AND g.id NOT IN (SELECT game_id FROM category_games WHERE category_id = a.category_id)
			 ORDER BY a.created_at`
		)
		.all(userId, categoryId) as GameRow[];
	return [
		...shared.map((r) => ({ ...toGame(r), addedByMe: false })),
		...mine.map((r) => ({ ...toGame(r), addedByMe: true }))
	];
}

export function catalog(): Game[] {
	return (
		sqlite.prepare(`SELECT ${GAME_COLS} FROM games g WHERE g.hidden = 0 ORDER BY g.name`).all() as GameRow[]
	).map(toGame);
}

/** Picked game ids per category, in rank order. */
export function picksByCategory(userId: number): Record<number, number[]> {
	const rows = sqlite
		.prepare(
			`SELECT p.category_id AS categoryId, p.game_id AS gameId FROM picks p
			 JOIN ballots b ON b.id = p.ballot_id WHERE b.user_id = ? ORDER BY p.category_id, p.rank`
		)
		.all(userId) as { categoryId: number; gameId: number }[];
	const out: Record<number, number[]> = {};
	for (const r of rows) (out[r.categoryId] ??= []).push(r.gameId);
	return out;
}

export class BallotError extends Error {}

function assertEditable(userId: number) {
	if (!votingOpen()) throw new BallotError('ปิดการโหวตแล้ว');
	if (isLocked(userId)) throw new BallotError('คุณส่งบัตรลงคะแนนไปแล้ว');
}

/**
 * Reopens a submitted ballot for edits. It stays submitted (and counted) meanwhile;
 * picks change as they are saved, and resubmitting posts the updated ballot to Discord.
 */
export function startEditing(userId: number) {
	sqlite.transaction(() => {
		if (!votingOpen()) throw new BallotError('ปิดการโหวตแล้ว');
		const res = sqlite
			.prepare('UPDATE ballots SET editing = 1, updated_at = ? WHERE user_id = ? AND submitted_at IS NOT NULL')
			.run(Date.now(), userId);
		if (res.changes !== 1) throw new BallotError('ยังไม่ได้ส่งบัตรลงคะแนน');
	}).immediate();
}

export function savePicks(userId: number, categoryId: number, gameIds: number[]) {
	if (gameIds.length > 3 || new Set(gameIds).size !== gameIds.length)
		throw new BallotError('เลือกได้สูงสุด 3 เกม ไม่ซ้ำกัน');
	const allowed = new Set(categoryGames(userId, categoryId).map((g) => g.id));
	if (!gameIds.every((id) => allowed.has(id))) throw new BallotError('เกมนี้ไม่อยู่ในหมวดนี้');

	sqlite.transaction(() => {
		assertEditable(userId);
		const ballotId = ensureBallot(userId);
		sqlite.prepare('DELETE FROM picks WHERE ballot_id = ? AND category_id = ?').run(ballotId, categoryId);
		const ins = sqlite.prepare('INSERT INTO picks (ballot_id, category_id, rank, game_id) VALUES (?, ?, ?, ?)');
		gameIds.forEach((gameId, i) => ins.run(ballotId, categoryId, i + 1, gameId));
	}).immediate();
}

export function addGames(userId: number, categoryId: number, gameIds: number[]) {
	if (gameIds.length === 0 || gameIds.length > 20) throw new BallotError('เลือกเกมไม่ถูกต้อง');
	sqlite.transaction(() => {
		assertEditable(userId);
		const exists = sqlite.prepare('SELECT 1 FROM games WHERE id = ? AND hidden = 0');
		const ins = sqlite.prepare(
			'INSERT OR IGNORE INTO added_games (user_id, category_id, game_id, created_at) VALUES (?, ?, ?, ?)'
		);
		for (const id of gameIds) {
			if (!exists.get(id)) throw new BallotError('ไม่พบเกมนี้ในรายชื่อ');
			ins.run(userId, categoryId, id, Date.now());
		}
	}).immediate();
}

/**
 * Submit, or resubmit after edits. Marks the ballot submitted,
 * auto-promotes voter-added games that reached the threshold, and queues the Discord report.
 */
export function submitBallot(user: SessionUser) {
	sqlite.transaction(() => {
		if (!votingOpen()) throw new BallotError('ปิดการโหวตแล้ว');
		const ballotId = ensureBallot(user.id);
		const edited = !!getBallot(user.id)?.editing;
		const res = sqlite
			.prepare(
				'UPDATE ballots SET submitted_at = ?, editing = 0 WHERE id = ? AND (submitted_at IS NULL OR editing = 1)'
			)
			.run(Date.now(), ballotId);
		if (res.changes !== 1) throw new BallotError('คุณส่งบัตรลงคะแนนไปแล้ว');

		const picked = sqlite
			.prepare('SELECT category_id AS categoryId, rank, game_id AS gameId FROM picks WHERE ballot_id = ?')
			.all(ballotId) as { categoryId: number; rank: number; gameId: number }[];

		promoteAddedGames(picked);
		enqueueVoteReport(ballotId, user, edited);
	}).immediate();
}

function promoteAddedGames(picked: { categoryId: number; gameId: number }[]) {
	const threshold = Number(getSetting('promote_threshold', '3'));
	const inList = sqlite.prepare('SELECT 1 FROM category_games WHERE category_id = ? AND game_id = ?');
	const voters = sqlite.prepare(
		`SELECT COUNT(DISTINCT b.user_id) AS n FROM picks p JOIN ballots b ON b.id = p.ballot_id
		 WHERE b.submitted_at IS NOT NULL AND p.category_id = ? AND p.game_id = ?`
	);
	const promote = sqlite.prepare(
		`INSERT OR IGNORE INTO category_games (category_id, game_id, source, sort_order)
		 VALUES (?, ?, 'promoted', (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM category_games WHERE category_id = ?))`
	);
	for (const { categoryId, gameId } of picked) {
		if (inList.get(categoryId, gameId)) continue;
		const { n } = voters.get(categoryId, gameId) as { n: number };
		if (n >= threshold) promote.run(categoryId, gameId, categoryId);
	}
}

export type SubmittedSlot = { rank: number; name: string; coverUrl: string | null };
export type SubmittedCategory = { slug: string; name: string; slots: SubmittedSlot[] };

/** Submitted ballot with every pick per category, in rank order. */
export function submittedBallot(ballotId: number): SubmittedCategory[] {
	const rows = sqlite
		.prepare(
			`SELECT c.slug, c.name AS categoryName, p.rank,
			        g.name AS gameName, g.cover_url AS coverUrl
			 FROM picks p JOIN categories c ON c.id = p.category_id JOIN games g ON g.id = p.game_id
			 WHERE p.ballot_id = ? ORDER BY c.sort_order, p.rank`
		)
		.all(ballotId) as {
		slug: string;
		categoryName: string;
		rank: number;
		gameName: string;
		coverUrl: string | null;
	}[];
	const out: SubmittedCategory[] = [];
	for (const c of listCategories()) {
		const slots = rows
			.filter((r) => r.slug === c.slug)
			.map((r) => ({ rank: r.rank, name: r.gameName, coverUrl: r.coverUrl }));
		out.push({ slug: c.slug, name: c.name, slots });
	}
	return out;
}

export type DraftCategory = {
	slug: string;
	name: string;
	picks: { rank: number; name: string; coverUrl: string | null; releaseDate: string | null }[];
};

/** The voter's own picks (draft or being edited), for the review screen (all names: it is their own ballot). */
export function draftBallot(userId: number): DraftCategory[] {
	const rows = sqlite
		.prepare(
			`SELECT p.category_id AS categoryId, p.rank, g.name, g.cover_url AS coverUrl,
			        g.release_date AS releaseDate
			 FROM picks p JOIN ballots b ON b.id = p.ballot_id JOIN games g ON g.id = p.game_id
			 WHERE b.user_id = ? ORDER BY p.rank`
		)
		.all(userId) as {
		categoryId: number;
		rank: number;
		name: string;
		coverUrl: string | null;
		releaseDate: string | null;
	}[];
	return listCategories().map((c) => ({
		slug: c.slug,
		name: c.name,
		picks: rows
			.filter((r) => r.categoryId === c.id)
			.map(({ rank, name, coverUrl, releaseDate }) => ({ rank, name, coverUrl, releaseDate }))
	}));
}
