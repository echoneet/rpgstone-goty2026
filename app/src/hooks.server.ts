import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE, readSession } from '#lib/server/auth.ts';
import { startOutboxWorker } from '#lib/server/webhook.ts';

startOutboxWorker();

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = readSession(event.cookies.get(SESSION_COOKIE));
	return resolve(event);
};
