import { redirect } from '@sveltejs/kit';
import { userAvatarUrl } from '#lib/server/auth.ts';
import { getBallot, submittedBallot } from '#lib/server/ballot.ts';

export const load = ({ locals }) => {
	if (!locals.user) redirect(303, '/signin?next=/voted');
	const ballot = getBallot(locals.user.id);
	if (!ballot?.submittedAt) redirect(303, '/');
	return {
		user: { username: locals.user.username, avatarUrl: userAvatarUrl(locals.user) },
		submittedAt: ballot.submittedAt,
		categories: submittedBallot(ballot.id)
	};
};
