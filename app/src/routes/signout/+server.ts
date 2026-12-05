import { redirect } from '@sveltejs/kit';
import { deleteSession } from '#lib/server/auth.ts';

export const POST = ({ cookies }) => {
	deleteSession(cookies);
	redirect(303, '/signin');
};
