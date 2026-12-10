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

export async function incrementRateLimit(
  key: string,
  windowMs: number,
  ctx: DbContext = getDbContext()
): Promise<number> {
  const now = Date.now();
  const rows = await ctx.db.select().from(rateLimits).where(eq(rateLimits.key, key)).limit(1);
  const row = rows[0];

  if (!row || row.windowResetAt <= now) {
    const windowResetAt = now + windowMs;
    await ctx.db
      .insert(rateLimits)
      .values({ key, count: 1, windowResetAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: { count: 1, windowResetAt },
      });
    return 1;
  }

  const nextCount = row.count + 1;
  await ctx.db.update(rateLimits).set({ count: nextCount }).where(eq(rateLimits.key, key));
  return nextCount;
}

export async function resetRateLimit(key: string, ctx: DbContext = getDbContext()): Promise<void> {
  await ctx.db.delete(rateLimits).where(eq(rateLimits.key, key));
}
