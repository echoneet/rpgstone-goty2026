import { redirect, error } from '@sveltejs/kit';
import { userAvatarUrl } from '#lib/server/auth.ts';
import {
	categoryGames,
	getBallot,
	listCategories,
	picksByCategory,
	votingOpen
} from '#lib/server/ballot.ts';

export const load = ({ locals, params, url }) => {
	if (!locals.user) redirect(303, `/signin?next=${encodeURIComponent(url.pathname)}`);
	if (getBallot(locals.user.id)?.submittedAt) redirect(303, '/voted');

	const categories = listCategories();
	const idx = categories.findIndex((c) => c.slug === params.slug);
	if (idx < 0) error(404, 'ไม่พบหมวดนี้');
	const category = categories[idx];
	const picks = picksByCategory(locals.user.id);

	return {
		user: { username: locals.user.username, avatarUrl: userAvatarUrl(locals.user) },
		open: votingOpen(),
		category,
		categories: categories.map((c) => ({ slug: c.slug, name: c.name, picked: picks[c.id]?.length ?? 0 })),
		prev: categories[idx - 1] ?? null,
		next: categories[idx + 1] ?? null,
		games: categoryGames(locals.user.id, category.id),
		picks: picks[category.id] ?? []
	};
};
