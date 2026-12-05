import { redirect, error } from '@sveltejs/kit';
import { getSetting } from '#lib/server/db/index.ts';
import {
	createSession,
	discordAccountCreatedAt,
	discordClient,
	discordConfigured,
	safeNext,
	upsertUser
} from '#lib/server/auth.ts';

export const GET = async ({ url, cookies }) => {
	if (!discordConfigured()) error(503, 'ยังไม่ได้ตั้งค่า Discord sign-in');
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const storedState = cookies.get('discord_state');
	const verifier = cookies.get('discord_verifier');
	const next = safeNext(cookies.get('signin_next'));
	for (const c of ['discord_state', 'discord_verifier', 'signin_next']) cookies.delete(c, { path: '/' });

	if (!code || !state || !verifier || state !== storedState) {
		redirect(303, `/signin?error=state&next=${encodeURIComponent(next)}`);
	}

	let me: { id: string; username: string; global_name: string | null; avatar: string | null };
	try {
		const tokens = await discordClient(url.origin).validateAuthorizationCode(code, verifier);
		const res = await fetch('https://discord.com/api/users/@me', {
			headers: { Authorization: `Bearer ${tokens.accessToken()}` }
		});
		if (!res.ok) throw new Error(`discord ${res.status}`);
		me = await res.json();
	} catch (e) {
		console.error('discord sign-in failed', e);
		redirect(303, `/signin?error=discord&next=${encodeURIComponent(next)}`);
	}

	const minDays = Number(getSetting('min_account_age_days', '30'));
	if (minDays > 0 && Date.now() - discordAccountCreatedAt(me.id) < minDays * 86400_000) {
		redirect(303, `/signin?error=age&next=${encodeURIComponent(next)}`);
	}

	const userId = upsertUser(me.id, me.global_name ?? me.username, me.avatar);
	createSession(cookies, userId, url.protocol === 'https:');
	redirect(303, next);
};
