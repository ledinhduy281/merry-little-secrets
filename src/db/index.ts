import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type AppDb = LibSQLDatabase<typeof schema>;

export interface DbContext {
  client: Client;
  db: AppDb;
}

const globalForDb = globalThis as unknown as {
  __mlsDbContext?: DbContext;
  __mlsDbInitialized?: Promise<void>;
};

function ensureLocalFileDir(url: string): void {
  if (!url.startsWith('file:')) return;
  const filePath = url.slice('file:'.length).split('?')[0];
  if (!filePath || filePath === ':memory:') return;
  const resolved = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(process.cwd(), filePath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
}

export function createDbContext(url?: string, authToken?: string): DbContext {
  const dbUrl = url ?? process.env.DATABASE_URL ?? 'file:./data/merry.db';
  const token = authToken ?? process.env.DATABASE_AUTH_TOKEN;

  ensureLocalFileDir(dbUrl);

  const client = createClient({
    url: dbUrl,
    timeout: 250,
    ...(token ? { authToken: token } : {}),
  });

  const db = drizzle(client, { schema });
  return { client, db };
}

const writeLocks = new WeakMap<DbContext, Promise<void>>();

export async function withDbWriteLock<T>(ctx: DbContext, fn: () => Promise<T>): Promise<T> {
  const prev = writeLocks.get(ctx) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  writeLocks.set(ctx, prev.then(() => next));
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function getDbContext(): DbContext {
  if (!globalForDb.__mlsDbContext) {
    globalForDb.__mlsDbContext = createDbContext();
  }
  return globalForDb.__mlsDbContext;
}

export async function runWithBusyRetry<T>(fn: () => Promise<T>, maxRetries = 12): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      const isBusy =
        msg.includes('sqlite_busy') ||
        msg.includes('database is locked') ||
        msg.includes('sqlite_locked') ||
        msg.includes('busy') ||
        msg.includes('locked');
      if (!isBusy || attempt === maxRetries) {
        throw err;
      }
      lastErr = err;
      const delayMs = Math.min(350, 20 * (attempt + 1) + Math.floor(Math.random() * 45));
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}
