import { redirect } from '@sveltejs/kit';
import { listCategories } from '#lib/server/ballot.ts';

export const load = () => {
	redirect(303, `/vote/${listCategories()[0].slug}`);
};
