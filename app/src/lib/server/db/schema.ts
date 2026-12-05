import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, primaryKey, uniqueIndex, index, check } from 'drizzle-orm/sqlite-core';

// Source of truth for the DB schema. After changing it run `npm run db:generate`
// and commit the new file in drizzle/; the app applies pending migrations on start.

export const users = sqliteTable('users', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	discordId: text('discord_id').notNull().unique(),
	username: text('username').notNull(),
	avatar: text('avatar'),
	createdAt: integer('created_at').notNull()
});

export const sessions = sqliteTable(
	'sessions',
	{
		id: text('id').primaryKey(), // sha256 of the cookie token
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		expiresAt: integer('expires_at').notNull()
	},
	(t) => [index('sessions_user').on(t.userId)]
);

export const games = sqliteTable('games', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	igdbId: integer('igdb_id').unique(),
	name: text('name').notNull().unique(),
	developer: text('developer'),
	publisher: text('publisher'),
	coverUrl: text('cover_url'),
	releaseDate: text('release_date'), // YYYY-MM-DD, first release anywhere
	platforms: text('platforms'), // JSON array of short labels
	hidden: integer('hidden').notNull().default(0)
});

export const categories = sqliteTable('categories', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull(),
	description: text('description').notNull(),
	sortOrder: integer('sort_order').notNull()
});

/** Shared recommended list per category: TGA nominees, RPG Stone's curated picks, auto-promoted voter-added games. */
export const categoryGames = sqliteTable(
	'category_games',
	{
		categoryId: integer('category_id')
			.notNull()
			.references(() => categories.id),
		gameId: integer('game_id')
			.notNull()
			.references(() => games.id),
		source: text('source').notNull(), // 'nominee' | 'curated' | 'promoted'
		sortOrder: integer('sort_order').notNull()
	},
	(t) => [primaryKey({ columns: [t.categoryId, t.gameId] })]
);

/** Games a voter added from the catalog; visible only on their own list. */
export const addedGames = sqliteTable(
	'added_games',
	{
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		categoryId: integer('category_id')
			.notNull()
			.references(() => categories.id),
		gameId: integer('game_id')
			.notNull()
			.references(() => games.id),
		createdAt: integer('created_at').notNull()
	},
	(t) => [primaryKey({ columns: [t.userId, t.categoryId, t.gameId] })]
);

export const ballots = sqliteTable('ballots', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	userId: integer('user_id')
		.notNull()
		.unique()
		.references(() => users.id),
	submittedAt: integer('submitted_at'),
	editing: integer('editing').notNull().default(0), // 1 = submitted, reopened for edits until resubmitted
	updatedAt: integer('updated_at').notNull()
});

export const picks = sqliteTable(
	'picks',
	{
		ballotId: integer('ballot_id')
			.notNull()
			.references(() => ballots.id),
		categoryId: integer('category_id')
			.notNull()
			.references(() => categories.id),
		rank: integer('rank').notNull(), // 1..3
		gameId: integer('game_id')
			.notNull()
			.references(() => games.id),
		revealed: integer('revealed').notNull().default(0) // no longer used (picks are all shown)
	},
	(t) => [
		primaryKey({ columns: [t.ballotId, t.categoryId, t.rank] }),
		uniqueIndex('picks_unique_game').on(t.ballotId, t.categoryId, t.gameId),
		index('picks_category_game').on(t.categoryId, t.gameId),
		check('picks_rank', sql`${t.rank} BETWEEN 1 AND 3`)
	]
);

export const webhookOutbox = sqliteTable('webhook_outbox', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	ballotId: integer('ballot_id')
		.notNull()
		.references(() => ballots.id),
	payload: text('payload').notNull(),
	attempts: integer('attempts').notNull().default(0),
	nextTryAt: integer('next_try_at').notNull(),
	sentAt: integer('sent_at'),
	lastError: text('last_error')
});

export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});
