import { redirect, fail } from '@sveltejs/kit';
import { userAvatarUrl } from '#lib/server/auth.ts';
import { BallotError, draftBallot, getBallot, submitBallot, votingOpen } from '#lib/server/ballot.ts';

export const load = ({ locals }) => {
	if (!locals.user) redirect(303, '/signin?next=/review');
	if (getBallot(locals.user.id)?.submittedAt) redirect(303, '/voted');
	return {
		user: { username: locals.user.username, avatarUrl: userAvatarUrl(locals.user) },
		open: votingOpen(),
		categories: draftBallot(locals.user.id)
	};
};

export const actions = {
	default: ({ locals }) => {
		if (!locals.user) return fail(401);
		try {
			submitBallot(locals.user);
		} catch (e) {
			if (e instanceof BallotError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/voted');
	}
};
