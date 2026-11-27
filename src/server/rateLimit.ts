// Per-IP rate limiting for every contribution endpoint.
//
// A fixed-window counter held in process memory. On serverless this resets per
// cold start and is not shared between instances, so it is a speed bump rather
// than a guarantee — which is the honest level of protection a portfolio site
// needs. The mechanisms that actually matter are server-side validation of the
// value being written and the owner's ability to purge.

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the caller may try again. Only meaningful when !ok. */
  retryAfter: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  check(key: string, now = Date.now()): RateLimitResult {
    this.sweep(now);
    const bucket = this.buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return { ok: true, retryAfter: 0 };
    }

    if (bucket.count >= this.limit) {
      return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
    }

    bucket.count += 1;
    return { ok: true, retryAfter: 0 };
  }

  /** Drop expired buckets so a long-lived process does not grow a bucket per
   *  IP that ever visited. */
  private sweep(now: number) {
    if (this.buckets.size < 512) return;
    for (const [key, b] of this.buckets) {
      if (now >= b.resetAt) this.buckets.delete(key);
    }
  }

  reset() {
    this.buckets.clear();
  }
}

/** Best-effort client identity. Behind Vercel this is the real client IP;
 *  locally it falls back to a constant, which is fine — you are the only
 *  visitor. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return headers.get('x-real-ip') ?? 'local';
}
