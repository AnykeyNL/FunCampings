/** Small in-memory limiter for login attempts (the site runs as one process). */
const attempts = new Map<string, { count: number; resetAt: number }>();

export function tooManyAttempts(key: string, limit = 10, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export function clearAttempts(key: string) {
  attempts.delete(key);
}
