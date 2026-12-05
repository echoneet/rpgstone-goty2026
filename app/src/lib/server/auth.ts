import crypto from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { Discord } from 'arctic';
import { sqlite } from './db';

export const SESSION_COOKIE = 'goty_session';
const SESSION_DAYS = 30;

export type SessionUser = { id: number; username: string; avatar: string | null; discordId: string };

const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export function createSession(cookies: Cookies, userId: number, secure: boolean) {
	const token = crypto.randomBytes(32).toString('base64url');
	const expiresAt = Date.now() + SESSION_DAYS * 86400_000;
	sqlite
		.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
		.run(hash(token), userId, expiresAt);
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure,
		expires: new Date(expiresAt)
	});
}

export function readSession(token: string | undefined): SessionUser | null {
	if (!token) return null;
	const row = sqlite
		.prepare(
			`SELECT u.id, u.username, u.avatar, u.discord_id AS discordId, s.expires_at AS expiresAt
			 FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`
		)
		.get(hash(token)) as (SessionUser & { expiresAt: number }) | undefined;
	if (!row || row.expiresAt < Date.now()) return null;
	const { expiresAt: _, ...user } = row;
	return user;
}

export function deleteSession(cookies: Cookies) {
	const token = cookies.get(SESSION_COOKIE);
	if (token) sqlite.prepare('DELETE FROM sessions WHERE id = ?').run(hash(token));
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function upsertUser(discordId: string, username: string, avatar: string | null): number {
	const row = sqlite
		.prepare(
			`INSERT INTO users (discord_id, username, avatar, created_at) VALUES (?, ?, ?, ?)
			 ON CONFLICT(discord_id) DO UPDATE SET username = excluded.username, avatar = excluded.avatar
			 RETURNING id`
		)
		.get(discordId, username, avatar, Date.now()) as { id: number };
	return row.id;
}

/** Discord snowflake → account creation time (ms). */
export function discordAccountCreatedAt(discordId: string): number {
	return Number((BigInt(discordId) >> 22n) + 1420070400000n);
}

export function discordConfigured() {
	return !!(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET);
}

export function discordClient(origin: string) {
	return new Discord(
		process.env.DISCORD_CLIENT_ID!,
		process.env.DISCORD_CLIENT_SECRET!,
		`${process.env.PUBLIC_ORIGIN ?? origin}/auth/discord/callback`
	);
}

/** Only allow same-site relative redirects after sign-in. */
export function safeNext(next: string | null | undefined): string {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
	return next;
}

/** Discord profile picture URL (or Discord's default picture). null for test users. */
export function userAvatarUrl(user: SessionUser): string | null {
	if (user.discordId.startsWith('dev:')) return null;
	if (user.avatar) return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png?size=64`;
	return `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(user.discordId) >> 22n) % 6n)}.png`;
}
