import { eq } from 'drizzle-orm';
import { getDbContext, type DbContext } from '@/db';
import { rateLimits } from '@/db/schema';

export interface RateLimitStatus {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
  ctx: DbContext = getDbContext()
): Promise<RateLimitStatus> {
  const now = Date.now();
  const rows = await ctx.db.select().from(rateLimits).where(eq(rateLimits.key, key)).limit(1);
  const row = rows[0];

  if (!row || row.windowResetAt <= now) {
    return {
      allowed: true,
      remaining: maxAttempts,
      retryAfterSeconds: 0,
    };
  }

  if (row.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((row.windowResetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - row.count),
    retryAfterSeconds: 0,
  };
}

/**
 * Atomically increments a sliding-window counter using a single SQLite upsert
 * so concurrent requests cannot race past the limit.
 */
export async function incrementRateLimit(
  key: string,
  windowMs: number,
  ctx: DbContext = getDbContext()
): Promise<number> {
  const now = Date.now();
  const nextReset = now + windowMs;
  const res = await ctx.client.execute({
    sql: `INSERT INTO rate_limits (key, count, window_reset_at)
          VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET
            count = CASE WHEN rate_limits.window_reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
            window_reset_at = CASE WHEN rate_limits.window_reset_at <= ? THEN excluded.window_reset_at ELSE rate_limits.window_reset_at END
          RETURNING count, window_reset_at`,
    args: [key, nextReset, now, now],
  });
  return Number(res.rows[0]?.count ?? 1);
}

/**
 * Atomically checks and increments a rate limit bucket in one DB round-trip.
 */
export async function consumeRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number,
  ctx: DbContext = getDbContext()
): Promise<RateLimitStatus> {
  const now = Date.now();
  const nextReset = now + windowMs;
  const res = await ctx.client.execute({
    sql: `INSERT INTO rate_limits (key, count, window_reset_at)
          VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET
            count = CASE WHEN rate_limits.window_reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
            window_reset_at = CASE WHEN rate_limits.window_reset_at <= ? THEN excluded.window_reset_at ELSE rate_limits.window_reset_at END
          RETURNING count, window_reset_at`,
    args: [key, nextReset, now, now],
  });
  const count = Number(res.rows[0]?.count ?? 1);
  const windowResetAt = Number(res.rows[0]?.window_reset_at ?? nextReset);

  if (count > maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((windowResetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - count),
    retryAfterSeconds: 0,
  };
}

export async function resetRateLimit(key: string, ctx: DbContext = getDbContext()): Promise<void> {
  await ctx.db.delete(rateLimits).where(eq(rateLimits.key, key));
}

export async function pruneExpiredRateLimits(ctx: DbContext = getDbContext()): Promise<void> {
  await ctx.client.execute({
    sql: 'DELETE FROM rate_limits WHERE window_reset_at <= ?',
    args: [Date.now()],
  });
}
