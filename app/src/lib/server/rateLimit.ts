// Small in-memory fixed-window limiter (one Node process, so no shared store is needed).
const buckets = new Map<string, { count: number; resetAt: number }>();

/** true = allowed. `limit` hits per `windowMs` per key. */
export function hit(key: string, limit: number, windowMs: number): boolean {
	const now = Date.now();
	const b = buckets.get(key);
	if (!b || b.resetAt <= now) {
		buckets.set(key, { count: 1, resetAt: now + windowMs });
		if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
		return true;
	}
	b.count++;
	return b.count <= limit;
}

/** Sign-in attempts: 10 per 10 minutes per IP. */
export const signInAllowed = (ip: string) => hit(`signin:${ip}`, 10, 10 * 60_000);
