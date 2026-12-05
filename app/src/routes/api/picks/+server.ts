import { json, error } from '@sveltejs/kit';
import { BallotError, listCategories, savePicks } from '#lib/server/ballot.ts';

export const POST = async ({ locals, request }) => {
	if (!locals.user) error(401, 'ต้องเข้าสู่ระบบก่อน');
	const body = (await request.json().catch(() => null)) as { category?: string; gameIds?: unknown } | null;
	const cat = listCategories().find((c) => c.slug === body?.category);
	const ids = body?.gameIds;
	if (!cat || !Array.isArray(ids) || !ids.every((x) => Number.isInteger(x))) error(400, 'ข้อมูลไม่ถูกต้อง');
	try {
		savePicks(locals.user.id, cat.id, ids as number[]);
	} catch (e) {
		if (e instanceof BallotError) error(409, e.message);
		throw e;
	}
	return json({ ok: true });
};
