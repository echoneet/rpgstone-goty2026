// Deletes one voter's ballot, picks and queued Discord post so they can vote again (testing only).
// Usage: npm run reset-vote -- <username>
import fs from 'node:fs';
import Database from 'better-sqlite3';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const name = process.argv[2];
if (!name) {
	console.log('Usage: npm run reset-vote -- <username>');
	process.exit(1);
}

const db = new Database(process.env.DATABASE_PATH ?? 'data/goty.db');
const users = db.prepare('SELECT id, username, discord_id FROM users WHERE username = ?').all(name);
if (users.length !== 1) {
	console.log(users.length ? 'More than one user with that name:' : 'No user with that name.', users);
	process.exit(1);
}
const ballot = db.prepare('SELECT id FROM ballots WHERE user_id = ?').get(users[0].id);
if (!ballot) {
	console.log(`${name} has no ballot.`);
	process.exit(0);
}
db.transaction(() => {
	db.prepare('DELETE FROM webhook_outbox WHERE ballot_id = ?').run(ballot.id);
	db.prepare('DELETE FROM picks WHERE ballot_id = ?').run(ballot.id);
	db.prepare('DELETE FROM ballots WHERE id = ?').run(ballot.id);
})();
console.log(`Reset ${name}'s vote. Posts already in Discord stay.`);
