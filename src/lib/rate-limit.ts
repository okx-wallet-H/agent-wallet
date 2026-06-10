/**
 * Simple in-memory rate limiter.
 * In production, replace with Redis-based limiter.
 */

interface RateLimitWindow {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitWindow>();

export function checkRateLimit(
  key: string,
  limit: { maxRequests: number; windowMs: number },
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = store.get(key);

  // Window expired or first request
  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + limit.windowMs });
    return { allowed: true, remaining: limit.maxRequests - 1, resetAt: now + limit.windowMs };
  }

  // Within window
  if (entry.count >= limit.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return { allowed: true, remaining: limit.maxRequests - entry.count, resetAt: entry.resetAt };
}
