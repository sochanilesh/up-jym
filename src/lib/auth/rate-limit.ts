import "server-only";

/**
 * Simple in-memory login throttle: 5 failed attempts per IP per 15 minutes.
 *
 * Limitation: on serverless hosting (Vercel) each instance keeps its own
 * memory, so this slows brute-force attempts rather than guaranteeing a
 * hard limit. Combined with a strong admin password it is adequate for
 * a single-admin MVP.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

const failures = new Map<string, { count: number; resetAt: number }>();

export function isLocked(key: string): { locked: boolean; retryInMinutes: number } {
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= Date.now()) return { locked: false, retryInMinutes: 0 };
  return {
    locked: entry.count >= MAX_FAILURES,
    retryInMinutes: Math.ceil((entry.resetAt - Date.now()) / 60000),
  };
}

export function recordFailure(key: string): void {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) {
    failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
  // Keep the map from growing without bound.
  if (failures.size > 1000) {
    for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k);
  }
}

export function clearFailures(key: string): void {
  failures.delete(key);
}
