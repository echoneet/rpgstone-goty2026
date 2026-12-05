import { redirect, error } from '@sveltejs/kit';
import { generateState, generateCodeVerifier } from 'arctic';
import { discordClient, discordConfigured, safeNext } from '#lib/server/auth.ts';
import { signInAllowed } from '#lib/server/rateLimit.ts';

export const GET = ({ url, cookies, getClientAddress }) => {
	if (!discordConfigured()) error(503, 'ยังไม่ได้ตั้งค่า Discord sign-in');
	if (!signInAllowed(getClientAddress())) {
		redirect(303, `/signin?error=rate&next=${encodeURIComponent(safeNext(url.searchParams.get('next')))}`);
	}
	const state = generateState();
	const verifier = generateCodeVerifier();
	const authUrl = discordClient(url.origin).createAuthorizationURL(state, verifier, ['identify']);
	const opts = { path: '/', httpOnly: true, sameSite: 'lax' as const, secure: url.protocol === 'https:', maxAge: 600 };
	cookies.set('discord_state', state, opts);
	cookies.set('discord_verifier', verifier, opts);
	cookies.set('signin_next', safeNext(url.searchParams.get('next')), opts);
	redirect(302, authUrl.toString(), { external: true });
};
