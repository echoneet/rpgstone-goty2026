import { redirect, fail } from '@sveltejs/kit';
import { dev } from '$app/env';
import { getSetting } from '#lib/server/db/index.ts';
import { createSession, discordConfigured, safeNext, upsertUser } from '#lib/server/auth.ts';
import { signInAllowed } from '#lib/server/rateLimit.ts';

const devLogin = () => dev || process.env.DEV_LOGIN === '1';

export const load = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'));
	if (locals.user) redirect(303, next);
	return {
		next,
		error: url.searchParams.get('error'),
		discord: discordConfigured(),
		devLogin: devLogin(),
		minAgeDays: Number(getSetting('min_account_age_days', '30'))
	};
};

export const actions = {
	dev: async ({ request, cookies, url, getClientAddress }) => {
		if (!devLogin()) return fail(404);
		if (!signInAllowed(getClientAddress())) return fail(429, { message: 'ลองบ่อยเกินไป รอสักครู่' });
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim().slice(0, 32);
		if (!name) return fail(400, { message: 'ใส่ชื่อก่อน' });
		const userId = upsertUser(`dev:${name.toLowerCase()}`, name, null);
		createSession(cookies, userId, url.protocol === 'https:');
		redirect(303, safeNext(String(form.get('next') ?? '')));
	}
};
