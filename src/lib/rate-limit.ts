interface RateLimitOptions {
  max: number;
  windowMs: number;
}

interface RateLimitResult {
  ok: boolean;
  remaining: number;
  resetAt: number;
  retryAfterMs: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function getKey(identifier: string, route: string): string {
  return `${route}:${identifier}`;
}

function pruneExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export interface RateLimiter {
  check(identifier: string): Promise<RateLimitResult>;
  reset(identifier: string): Promise<void>;
}

export function createRateLimiter(
  route: string,
  options: RateLimitOptions
): RateLimiter {
  const { max, windowMs } = options;
  return {
    async check(identifier: string): Promise<RateLimitResult> {
      const now = Date.now();
      if (buckets.size > 10000) pruneExpired(now);
      const key = getKey(identifier, route);
      const existing = buckets.get(key);
      if (!existing || existing.resetAt <= now) {
        const resetAt = now + windowMs;
        buckets.set(key, { count: 1, resetAt });
        return {
          ok: true,
          remaining: max - 1,
          resetAt,
          retryAfterMs: 0,
        };
      }
      if (existing.count >= max) {
        return {
          ok: false,
          remaining: 0,
          resetAt: existing.resetAt,
          retryAfterMs: existing.resetAt - now,
        };
      }
      existing.count += 1;
      return {
        ok: true,
        remaining: max - existing.count,
        resetAt: existing.resetAt,
        retryAfterMs: 0,
      };
    },
    async reset(identifier: string): Promise<void> {
      buckets.delete(getKey(identifier, route));
    },
  };
}

export const signInRateLimit = createRateLimiter("auth:sign-in", {
  max: 5,
  windowMs: 1000 * 60 * 15,
});

export const signUpRateLimit = createRateLimiter("auth:sign-up", {
  max: 3,
  windowMs: 1000 * 60 * 60,
});

export const forgotPasswordRateLimit = createRateLimiter("auth:forgot-password", {
  max: 3,
  windowMs: 1000 * 60 * 60,
});

export const twoFactorRateLimit = createRateLimiter("auth:2fa", {
  max: 5,
  windowMs: 1000 * 60 * 15,
});

export const accountUpdateRateLimit = createRateLimiter("account:update", {
  max: 10,
  windowMs: 1000 * 60,
});

export function getClientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip");
  if (realIp) return realIp;
  return "unknown";
}
