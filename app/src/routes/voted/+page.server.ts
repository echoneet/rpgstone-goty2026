import { redirect, fail } from '@sveltejs/kit';
import { userAvatarUrl } from '#lib/server/auth.ts';
import { BallotError, getBallot, startEditing, submittedBallot, votingOpen } from '#lib/server/ballot.ts';

export const load = ({ locals }) => {
	if (!locals.user) redirect(303, '/signin?next=/voted');
	const ballot = getBallot(locals.user.id);
	if (!ballot?.submittedAt) redirect(303, '/');
	if (ballot.editing) redirect(303, '/review');
	return {
		user: { username: locals.user.username, avatarUrl: userAvatarUrl(locals.user) },
		open: votingOpen(),
		submittedAt: ballot.submittedAt,
		categories: submittedBallot(ballot.id)
	};
};

export const actions = {
	edit: ({ locals }) => {
		if (!locals.user) return fail(401);
		try {
			startEditing(locals.user.id);
		} catch (e) {
			if (e instanceof BallotError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/review');
	}
};
