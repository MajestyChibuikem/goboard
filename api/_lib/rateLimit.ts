// Minimal fixed-window, per-instance rate limiter.
//
// Serverless instances don't share memory, so on a busy deployment this is a
// best-effort brake, not a hard guarantee — for a low-traffic Hobby deployment
// it is enough to stop one signed-in user from draining the Gemini quota by
// spamming the endpoint. A shared store (e.g. Firestore or Upstash) would be
// the upgrade if abuse ever shows up.

export interface RateLimiter {
  /** Returns true if the call is allowed, false if the limit is already reached. */
  check: (key: string) => boolean;
}

export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  const sweep = (now: number) => {
    // Keep the map bounded even under adversarial key churn.
    if (buckets.size <= 5000) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  };

  return {
    check(key: string): boolean {
      const now = Date.now();
      sweep(now);
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (bucket.count >= limit) return false;
      bucket.count += 1;
      return true;
    },
  };
}
