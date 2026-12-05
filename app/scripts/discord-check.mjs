// Checks the Discord settings in .env without posting anything.
// Usage: npm run discord:check
import fs from 'node:fs';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const { DISCORD_CLIENT_ID: id, DISCORD_CLIENT_SECRET: secret, DISCORD_WEBHOOK_URL: hook, PUBLIC_ORIGIN } =
	process.env;
let ok = true;
const fail = (msg) => ((ok = false), console.log('✗', msg));

// 1. Sign-in: client id + secret are valid (client_credentials grant; the token is discarded).
if (!id || !secret) fail('DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET not set → sign-in disabled');
else {
	const res = await fetch('https://discord.com/api/oauth2/token', {
		method: 'POST',
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64')
		},
		body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'identify' })
	});
	if (res.ok) console.log('✓ Sign-in: client id and secret accepted by Discord');
	else fail(`Sign-in: Discord rejected the client id/secret (${res.status})`);
	console.log(`  Redirect URL to register in the portal: ${PUBLIC_ORIGIN ?? 'http://localhost:5173'}/auth/discord/callback`);
}

// 2. Webhook: GET returns its info without posting a message.
if (!hook) fail('DISCORD_WEBHOOK_URL not set → vote reports stay queued in webhook_outbox');
else {
	const res = await fetch(hook).catch(() => null);
	if (res?.ok) {
		const w = await res.json();
		console.log(`✓ Webhook: "${w.name}" → channel ${w.channel_id}`);
	} else fail(`Webhook: URL not valid (${res?.status ?? 'network error'})`);
}

process.exit(ok ? 0 : 1);
