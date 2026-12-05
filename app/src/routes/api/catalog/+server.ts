import { json, error } from '@sveltejs/kit';
import { catalog } from '#lib/server/ballot.ts';

// Full game catalog for the "เพิ่มเกม" picker. Loaded once when the picker first opens.
export const GET = ({ locals, setHeaders }) => {
	if (!locals.user) error(401, 'ต้องเข้าสู่ระบบก่อน');
	setHeaders({ 'cache-control': 'private, max-age=300' });
	return json(catalog());
};
