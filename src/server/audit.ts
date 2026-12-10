import crypto from 'node:crypto';
import { getDbContext, type DbContext } from '@/db';
import { auditLogs, type AppMode } from '@/db/schema';

const FORBIDDEN_METADATA_KEYS = new Set([
  'recipient',
  'recipientId',
  'recipientName',
  'recoveryCode',
  'code',
  'token',
  'wrappingKey',
  'sealedRecipientCt',
  'unclaimedRecipientEnc',
  'assignments',
]);

function sanitizeMetadata(meta: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (FORBIDDEN_METADATA_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

export async function logAudit(
  mode: AppMode,
  actorType: 'admin' | 'system',
  action: string,
  metadata: Record<string, unknown> = {},
  ctx: DbContext = getDbContext()
): Promise<void> {
  await ctx.db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    mode,
    actorType,
    action,
    metadataJson: JSON.stringify(sanitizeMetadata(metadata)),
    createdAt: Date.now(),
  });
}
