import crypto from 'node:crypto';
import type { Transaction } from '@libsql/client';
import { getDbContext, runWithBusyRetry, withDbWriteLock, type DbContext } from '@/db';
import type { AppMode } from '@/db/schema';
import {
  canonicalizeRecoveryCode,
  decryptCompact,
  decryptAesGcm,
  deriveScryptHex,
  deriveScryptKey,
  encryptAesGcm,
  encryptCompact,
  generateRecoveryCode,
  getAppEncryptionKey,
  hmacSha256Hex,
  randomBytesHex,
  sha256Hex,
  timingSafeEqualHex,
  validateCustomRecoveryCode,
} from '@/server/crypto';
import { generateDerangement } from '@/server/derangement';
import { checkRateLimit, incrementRateLimit, resetRateLimit } from '@/server/rate-limit';
import { normalizeVietnamese } from '@/lib/vietnamese';

export class VaultError extends Error {
  constructor(
    public readonly code:
      | 'EVENT_NOT_OPEN'
      | 'NOT_FOUND'
      | 'ALREADY_DRAWN'
      | 'NEED_MORE_PARTICIPANTS'
      | 'NO_UNDRAWN_REMAINING'
      | 'REMOVAL_LOCKED'
      | 'INVALID_STATE'
      | 'INVALID_CODE'
      | 'RATE_LIMITED'
      | 'UNAUTHORIZED',
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'VaultError';
  }
}

export interface ParticipantSessionCookiePayload {
  sid: string;
  mode: AppMode;
  eventRound: number;
  participantId: string;
  token: string;
  wrappingKeyBase64: string;
}

export interface PendingTicketCookiePayload {
  mode: AppMode;
  eventRound: number;
  participantId: string;
  code: string;
}

export interface PublicParticipantView {
  id: string;
  fullName: string;
  characterConfigJson: string;
  hasDrawn: boolean;
}

export interface AdminRevealedAssignment {
  mode: AppMode;
  giver: PublicParticipantView;
  recipient: PublicParticipantView;
  claimedAt: number | null;
}

export interface WithdrawParticipantResult {
  withdrawnId: string;
  withdrawnName: string;
  remainingCount: number;
  reopenedParticipants: Array<{ id: string; fullName: string }>;
}

export interface RedirectRecipientGenderResult {
  swapped: boolean;
  alreadyMatched: boolean;
  totalParticipants: number;
  drawnCount: number;
  validBijection: boolean;
  zeroFixedPoints: boolean;
  drawnPreservedCount: number;
  postWithdrawalBijectionValid: boolean;
}

export interface ReshuffleUndrawnResult {
  totalParticipants: number;
  drawnCount: number;
  reshuffledUndrawnCount: number;
  validBijection: boolean;
  zeroFixedPoints: boolean;
  drawnPreservedCount: number;
}

export interface SpliceParticipantBetweenResult {
  participantId: string;
  fullName: string;
  totalParticipants: number;
  drawnCount: number;
  eventStatus: string;
  validBijection: boolean;
  zeroFixedPoints: boolean;
  othersPreservedCount: number;
}

export interface ClaimDrawResult {
  idempotent: boolean;
  giver: PublicParticipantView;
  recipient: PublicParticipantView;
  ticketPending: boolean;
  recoveryCode?: string;
  sessionCookiePayload: ParticipantSessionCookiePayload;
  pendingTicketCookiePayload?: PendingTicketCookiePayload;
}

function makeUnclaimedTag(mode: AppMode, eventRound: number, recipientId: string): string {
  const key = getAppEncryptionKey();
  return hmacSha256Hex(key, `${mode}:round:${eventRound}:recipient:${recipientId}`);
}

async function runWriteTx<T>(
  ctx: DbContext,
  fn: (tx: Transaction) => Promise<T>
): Promise<T> {
  return withDbWriteLock(ctx, () =>
    runWithBusyRetry(async () => {
      const tx = await ctx.client.transaction('write');
      try {
        const result = await fn(tx);
        await tx.commit();
        return result;
      } catch (err) {
        try {
          await tx.rollback();
        } catch {
          // Ignore rollback error if already rolled back
        }
        throw err;
      }
    })
  );
}

function rowToParticipant(row: Record<string, unknown>): PublicParticipantView {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    characterConfigJson: String(row.character_config_json),
    hasDrawn: Boolean(Number(row.has_drawn)),
  };
}

/**
 * Generates a fresh cryptographically random derangement for all active participants
 * in `mode` and opens the event. Strictly blind — returns no assignment data.
 */
export async function openEventAndGenerateDerangement(
  mode: AppMode,
  ctx: DbContext = getDbContext()
): Promise<{ participantCount: number; eventRound: number }> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg) {
      throw new VaultError('INVALID_STATE', 400, 'Event configuration is not initialized.');
    }
    const status = String(cfg.status);
    if (status !== 'draft') {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Can only open an event while it is in Draft status.'
      );
    }

    const partRes = await tx.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
      args: [mode],
    });
    const ids = partRes.rows.map((r) => String(r.id));
    if (ids.length < 2) {
      throw new VaultError(
        'NEED_MORE_PARTICIPANTS',
        400,
        'At least 2 participants are required before opening the event.'
      );
    }

    const eventRound = Number(cfg.event_round);
    const derangement = generateDerangement(ids);
    const appKey = getAppEncryptionKey();
    const now = Date.now();

    const batchWrites: Array<{ sql: string; args: Array<string | number | null> }> = [
      { sql: 'DELETE FROM assignments WHERE mode = ?', args: [mode] },
      {
        sql: 'UPDATE participants SET has_drawn = 0, drawn_at = NULL, ticket_confirmed = 0 WHERE mode = ?',
        args: [mode],
      },
    ];

    for (const [giverId, recipientId] of derangement.entries()) {
      const enc = encryptCompact(appKey, recipientId);
      const tag = makeUnclaimedTag(mode, eventRound, recipientId);
      batchWrites.push({
        sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [crypto.randomUUID(), mode, giverId, enc, tag, enc],
      });
    }

    batchWrites.push({
      sql: `UPDATE event_config
            SET status = 'open', opened_at = ?, updated_at = ?
            WHERE mode = ?`,
      args: [now, now, mode],
    });

    await tx.batch(batchWrites);

    return { participantCount: ids.length, eventRound };
  });
}

/**
 * Re-generates the derangement while Open and 0 draws have occurred.
 */
export async function regenerateDerangementWhileZeroDraws(
  mode: AppMode,
  ctx: DbContext = getDbContext()
): Promise<void> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg || String(cfg.status) !== 'open') {
      throw new VaultError('INVALID_STATE', 409, 'Event is not currently open.');
    }

    const drawnRes = await tx.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM participants WHERE mode = ? AND has_drawn = 1',
      args: [mode],
    });
    if (Number(drawnRes.rows[0]?.cnt ?? 0) > 0) {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Cannot reshuffle the entire roster after participants have already drawn.'
      );
    }

    const partRes = await tx.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
      args: [mode],
    });
    const ids = partRes.rows.map((r) => String(r.id));
    if (ids.length < 2) {
      throw new VaultError(
        'NEED_MORE_PARTICIPANTS',
        400,
        'At least 2 participants are required to maintain Secret Santa pairings.'
      );
    }

    const eventRound = Number(cfg.event_round);
    const derangement = generateDerangement(ids);
    const appKey = getAppEncryptionKey();

    await tx.execute({ sql: 'DELETE FROM assignments WHERE mode = ?', args: [mode] });

    for (const [giverId, recipientId] of derangement.entries()) {
      const enc = encryptCompact(appKey, recipientId);
      const tag = makeUnclaimedTag(mode, eventRound, recipientId);
      await tx.execute({
        sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [crypto.randomUUID(), mode, giverId, enc, tag, enc],
      });
    }
  });
}

/**
 * Zero-leak latecomer insertion: inserts a new participant while Open (with >= 1 drawn)
 * by splicing into a randomly chosen UNDRAWN participant's assignment.
 * Never reads or modifies any claimed row.
 */
export async function addLatecomerWithZeroLeak(
  mode: AppMode,
  newParticipant: {
    id: string;
    fullName: string;
    normalizedName: string;
    sortOrder: number;
    characterConfigJson: string;
  },
  ctx: DbContext = getDbContext()
): Promise<void> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg) {
      throw new VaultError('INVALID_STATE', 400, 'Event configuration not found.');
    }
    const status = String(cfg.status);
    if (status === 'closed' || status === 'archived') {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Cannot add new participants when the event is closed or archived.'
      );
    }

    const now = Date.now();
    await tx.execute({
      sql: `INSERT INTO participants (id, mode, full_name, normalized_name, sort_order, character_config_json, has_drawn, ticket_confirmed, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      args: [
        newParticipant.id,
        mode,
        newParticipant.fullName,
        newParticipant.normalizedName,
        newParticipant.sortOrder,
        newParticipant.characterConfigJson,
        now,
        now,
      ],
    });

    if (status === 'draft') {
      return;
    }

    const drawnCountRes = await tx.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM participants WHERE mode = ? AND has_drawn = 1',
      args: [mode],
    });
    const drawnCount = Number(drawnCountRes.rows[0]?.cnt ?? 0);

    const eventRound = Number(cfg.event_round);
    const appKey = getAppEncryptionKey();

    if (drawnCount === 0) {
      const partRes = await tx.execute({
        sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: [mode],
      });
      const ids = partRes.rows.map((r) => String(r.id));
      if (ids.length < 2) return;
      const derangement = generateDerangement(ids);
      await tx.execute({ sql: 'DELETE FROM assignments WHERE mode = ?', args: [mode] });
      for (const [giverId, recipientId] of derangement.entries()) {
        const enc = encryptCompact(appKey, recipientId);
        const tag = makeUnclaimedTag(mode, eventRound, recipientId);
        await tx.execute({
          sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [crypto.randomUUID(), mode, giverId, enc, tag, enc],
        });
      }
      return;
    }

    // Open with >= 1 draw: pick a random unclaimed row (U -> R), change to U -> N and insert N -> R
    const unclaimedRes = await tx.execute({
      sql: `SELECT id, giver_id, unclaimed_recipient_enc
            FROM assignments
            WHERE mode = ? AND unclaimed_recipient_enc IS NOT NULL`,
      args: [mode],
    });

    if (unclaimedRes.rows.length === 0) {
      throw new VaultError(
        'NO_UNDRAWN_REMAINING',
        409,
        'All existing participants have already drawn, so a latecomer cannot be inserted without breaking existing assignments.'
      );
    }

    const pickIdx = crypto.randomInt(0, unclaimedRes.rows.length);
    const picked = unclaimedRes.rows[pickIdx];
    const oldRecipientId = decryptCompact(appKey, String(picked.unclaimed_recipient_enc));

    // Notice oldRecipientId != U (from derangement), and newParticipant.id != U and != oldRecipientId
    const newEncForU = encryptCompact(appKey, newParticipant.id);
    const newTagForU = makeUnclaimedTag(mode, eventRound, newParticipant.id);
    const newEncForN = encryptCompact(appKey, oldRecipientId);
    const newTagForN = makeUnclaimedTag(mode, eventRound, oldRecipientId);

    // Clear U's tag briefly or update directly since newTagForU is fresh and oldTag moves to N
    await tx.execute({
      sql: `UPDATE assignments
            SET unclaimed_recipient_enc = ?, unclaimed_recipient_tag = ?, admin_recipient_enc = ?
            WHERE id = ?`,
      args: [newEncForU, newTagForU, newEncForU, String(picked.id)],
    });

    await tx.execute({
      sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [crypto.randomUUID(), mode, newParticipant.id, newEncForN, newTagForN, newEncForN],
    });
  });
}

/**
 * Deletes a participant only when Draft or Open with 0 draws.
 */
export async function removeParticipantBlindly(
  mode: AppMode,
  participantId: string,
  ctx: DbContext = getDbContext()
): Promise<void> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg) {
      throw new VaultError('INVALID_STATE', 400, 'Event configuration not found.');
    }
    const status = String(cfg.status);
    if (status === 'closed' || status === 'archived') {
      throw new VaultError('INVALID_STATE', 409, 'Event is closed or archived.');
    }

    const existingRes = await tx.execute({
      sql: 'SELECT id FROM participants WHERE id = ? AND mode = ? LIMIT 1',
      args: [participantId, mode],
    });
    if (existingRes.rows.length === 0) {
      throw new VaultError('NOT_FOUND', 404, 'Participant not found.');
    }

    if (status === 'open') {
      const drawnRes = await tx.execute({
        sql: 'SELECT COUNT(*) AS cnt FROM participants WHERE mode = ? AND has_drawn = 1',
        args: [mode],
      });
      if (Number(drawnRes.rows[0]?.cnt ?? 0) > 0) {
        throw new VaultError(
          'REMOVAL_LOCKED',
          409,
          'Participants have already drawn, so direct deletion is blocked. Use Withdraw & Splice Cycle instead.'
        );
      }

      const countRes = await tx.execute({
        sql: 'SELECT COUNT(*) AS cnt FROM participants WHERE mode = ?',
        args: [mode],
      });
      if (Number(countRes.rows[0]?.cnt ?? 0) <= 2) {
        throw new VaultError(
          'NEED_MORE_PARTICIPANTS',
          400,
          'At least 2 participants must remain while the event is open.'
        );
      }
    }

    await tx.execute({
      sql: 'DELETE FROM participants WHERE id = ? AND mode = ?',
      args: [participantId, mode],
    });

    if (status === 'open') {
      const partRes = await tx.execute({
        sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: [mode],
      });
      const ids = partRes.rows.map((r) => String(r.id));
      const eventRound = Number(cfg.event_round);
      const derangement = generateDerangement(ids);
      const appKey = getAppEncryptionKey();

      await tx.execute({ sql: 'DELETE FROM assignments WHERE mode = ?', args: [mode] });
      for (const [giverId, recipientId] of derangement.entries()) {
        const enc = encryptCompact(appKey, recipientId);
        const tag = makeUnclaimedTag(mode, eventRound, recipientId);
        await tx.execute({
          sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [crypto.randomUUID(), mode, giverId, enc, tag, enc],
        });
      }
    }
  });
}

/**
 * Safely withdraws a participant while the event is Open (even after others have drawn)
 * by splicing the Secret Santa cycle around them.
 * - If their Secret Santa (A) hasn't drawn yet, A is silently re-pointed to X's recipient (B).
 * - If A already drew X, A's single draw is reopened with recipient B (A's old session invalidated).
 * - If A <-> X form a 2-cycle, splices cleanly via another participant U (preferring undrawn).
 */
export async function withdrawParticipantAndSplice(
  mode: AppMode,
  participantId: string,
  ctx: DbContext = getDbContext()
): Promise<WithdrawParticipantResult> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg || String(cfg.status) !== 'open') {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Can only withdraw and splice the cycle while the event is open.'
      );
    }
    const eventRound = Number(cfg.event_round);

    const [partRes, assignRes] = await Promise.all([
      tx.execute({
        sql: 'SELECT id, full_name, has_drawn FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: [mode],
      }),
      tx.execute({
        sql: `SELECT id, giver_id, unclaimed_recipient_enc, admin_recipient_enc
              FROM assignments WHERE mode = ?`,
        args: [mode],
      }),
    ]);

    const partById = new Map<string, { id: string; fullName: string; hasDrawn: boolean }>();
    for (const row of partRes.rows) {
      partById.set(String(row.id), {
        id: String(row.id),
        fullName: String(row.full_name),
        hasDrawn: Boolean(Number(row.has_drawn)),
      });
    }

    const withdrawn = partById.get(participantId);
    if (!withdrawn) {
      throw new VaultError('NOT_FOUND', 404, 'Participant not found.');
    }

    if (partById.size < 3) {
      throw new VaultError(
        'NEED_MORE_PARTICIPANTS',
        400,
        'At least 2 participants must remain while the event is open.'
      );
    }

    const appKey = getAppEncryptionKey();
    const assignByGiver = new Map<string, { assignId: string; recipientId: string }>();
    const giverByRecipient = new Map<string, string>();

    for (const row of assignRes.rows) {
      const giverId = String(row.giver_id);
      const cipher = row.admin_recipient_enc ?? row.unclaimed_recipient_enc;
      if (!cipher) {
        throw new VaultError(
          'INVALID_STATE',
          500,
          'Missing encrypted pairing data required to splice the cycle automatically.'
        );
      }
      const recipientId = decryptCompact(appKey, String(cipher));
      assignByGiver.set(giverId, { assignId: String(row.id), recipientId });
      giverByRecipient.set(recipientId, giverId);
    }

    const xAssign = assignByGiver.get(participantId);
    const giverOfXId = giverByRecipient.get(participantId);
    if (!xAssign || !giverOfXId) {
      throw new VaultError(
        'INVALID_STATE',
        500,
        'Could not locate pairing link for this participant.'
      );
    }

    const bId = xAssign.recipientId;
    const updates: Array<{ giverId: string; newRecipientId: string }> = [];

    if (giverOfXId !== bId) {
      // Standard case: A -> X -> B becomes A -> B
      updates.push({ giverId: giverOfXId, newRecipientId: bId });
    } else {
      // 2-cycle case: A <-> X. Splice via U -> R so U -> A and A -> R
      const others = Array.from(partById.values()).filter(
        (p) => p.id !== participantId && p.id !== giverOfXId && assignByGiver.has(p.id)
      );
      if (others.length === 0) {
        throw new VaultError(
          'INVALID_STATE',
          500,
          'No eligible participant found to splice the cycle.'
        );
      }
      const undrawnOthers = others.filter((p) => !p.hasDrawn);
      const pool = undrawnOthers.length > 0 ? undrawnOthers : others;
      const pickedU = pool[crypto.randomInt(0, pool.length)];
      const uAssign = assignByGiver.get(pickedU.id)!;
      updates.push({ giverId: pickedU.id, newRecipientId: giverOfXId });
      updates.push({ giverId: giverOfXId, newRecipientId: uAssign.recipientId });
    }

    const now = Date.now();
    const reopenedParticipants: Array<{ id: string; fullName: string }> = [];
    const batchWrites: Array<{ sql: string; args: Array<string | number | null> }> = [
      { sql: 'DELETE FROM assignments WHERE mode = ? AND giver_id = ?', args: [mode, participantId] },
      { sql: 'DELETE FROM participant_sessions WHERE mode = ? AND participant_id = ?', args: [mode, participantId] },
      { sql: 'DELETE FROM participants WHERE id = ? AND mode = ?', args: [participantId, mode] },
    ];

    for (const { giverId, newRecipientId } of updates) {
      const giverAssign = assignByGiver.get(giverId);
      const giverPart = partById.get(giverId);
      if (!giverAssign || !giverPart) {
        throw new VaultError('INVALID_STATE', 500, 'Invalid participant data during cycle splice.');
      }

      const newEnc = encryptCompact(appKey, newRecipientId);
      const newTag = makeUnclaimedTag(mode, eventRound, newRecipientId);

      batchWrites.push({
        sql: `UPDATE assignments
              SET unclaimed_recipient_enc = ?,
                  unclaimed_recipient_tag = ?,
                  admin_recipient_enc = ?,
                  sealed_recipient_ct = NULL,
                  sealed_iv = NULL,
                  sealed_tag = NULL,
                  seal_salt = NULL,
                  auth_salt = NULL,
                  recovery_code_hash = NULL,
                  claimed_at = NULL
              WHERE id = ? AND mode = ?`,
        args: [newEnc, newTag, newEnc, giverAssign.assignId, mode],
      });

      if (giverPart.hasDrawn) {
        batchWrites.push({
          sql: `UPDATE participants
                SET has_drawn = 0, drawn_at = NULL, ticket_confirmed = 0, updated_at = ?
                WHERE id = ? AND mode = ?`,
          args: [now, giverId, mode],
        });
        batchWrites.push({
          sql: 'DELETE FROM participant_sessions WHERE mode = ? AND participant_id = ?',
          args: [mode, giverId],
        });
        reopenedParticipants.push({ id: giverPart.id, fullName: giverPart.fullName });
      }
    }

    await tx.batch(batchWrites);

    return {
      withdrawnId: withdrawn.id,
      withdrawnName: withdrawn.fullName,
      remainingCount: partById.size - 1,
      reopenedParticipants,
    };
  });
}

/**
 * Safely redirects an undrawn participant's (`participantId`) Secret Santa recipient
 * to a randomly chosen eligible participant of `targetGender` by atomically swapping
 * only two unclaimed assignments (`A -> Y` and `Z -> F` become `A -> F` and `Z -> Y`).
 * Never touches drawn participants and never exposes participant names or pairings.
 */
export async function redirectUndrawnRecipientByGender(
  mode: AppMode,
  participantId: string,
  targetGender: 'feminine' | 'masculine',
  ctx: DbContext = getDbContext()
): Promise<RedirectRecipientGenderResult> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg || String(cfg.status) !== 'open') {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Can only redirect pairings while the event is open.'
      );
    }
    const eventRound = Number(cfg.event_round);

    const [partRes, assignRes] = await Promise.all([
      tx.execute({
        sql: 'SELECT id, has_drawn, character_config_json FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: [mode],
      }),
      tx.execute({
        sql: `SELECT id, giver_id, unclaimed_recipient_enc, admin_recipient_enc, claimed_at
              FROM assignments WHERE mode = ?`,
        args: [mode],
      }),
    ]);

    const partById = new Map<
      string,
      { id: string; hasDrawn: boolean; genderStyle: string | undefined }
    >();
    for (const row of partRes.rows) {
      let genderStyle: string | undefined;
      try {
        const parsedCfg = JSON.parse(String(row.character_config_json)) as {
          genderStyle?: unknown;
        };
        if (typeof parsedCfg.genderStyle === 'string') {
          genderStyle = parsedCfg.genderStyle;
        }
      } catch {
        genderStyle = undefined;
      }
      partById.set(String(row.id), {
        id: String(row.id),
        hasDrawn: Boolean(Number(row.has_drawn)),
        genderStyle,
      });
    }

    const targetA = partById.get(participantId);
    if (!targetA) {
      throw new VaultError('NOT_FOUND', 404, 'Participant not found.');
    }
    if (targetA.hasDrawn) {
      throw new VaultError(
        'ALREADY_DRAWN',
        409,
        'This participant has already drawn, so their recipient cannot be redirected.'
      );
    }

    const appKey = getAppEncryptionKey();
    const beforeAssignByGiver = new Map<
      string,
      { assignId: string; recipientId: string; claimedAt: number | null }
    >();
    const giverByRecipient = new Map<string, string>();

    for (const row of assignRes.rows) {
      const giverId = String(row.giver_id);
      const enc = row.unclaimed_recipient_enc ?? row.admin_recipient_enc;
      if (!enc) {
        throw new VaultError(
          'INVALID_STATE',
          500,
          'Missing encrypted pairing data required to validate and redirect.'
        );
      }
      const recipientId = decryptCompact(appKey, String(enc));
      const claimedAt = row.claimed_at === null || row.claimed_at === undefined ? null : Number(row.claimed_at);
      beforeAssignByGiver.set(giverId, {
        assignId: String(row.id),
        recipientId,
        claimedAt,
      });
      giverByRecipient.set(recipientId, giverId);
    }

    const aAssign = beforeAssignByGiver.get(participantId);
    const giverOfAId = giverByRecipient.get(participantId);
    if (!aAssign || !giverOfAId || aAssign.claimedAt !== null) {
      throw new VaultError(
        'ALREADY_DRAWN',
        409,
        'This participant draw is no longer unclaimed.'
      );
    }

    const verifyFullInvariants = (
      rows: Array<Record<string, unknown>>,
      expectedParticipantAId: string,
      expectedGiverOfAId: string
    ): {
      validBijection: boolean;
      zeroFixedPoints: boolean;
      drawnPreservedCount: number;
      postWithdrawalBijectionValid: boolean;
    } => {
      const givers = new Set<string>();
      const recipients = new Set<string>();
      const mapAfter = new Map<string, string>();
      let drawnPreservedCount = 0;

      for (const r of rows) {
        const gId = String(r.giver_id);
        const encAfter = r.admin_recipient_enc ?? r.unclaimed_recipient_enc;
        if (!encAfter) {
          throw new VaultError('INVALID_STATE', 500, 'Missing pairing data after redirect.');
        }
        const recId = decryptCompact(appKey, String(encAfter));
        if (r.unclaimed_recipient_enc && decryptCompact(appKey, String(r.unclaimed_recipient_enc)) !== recId) {
          throw new VaultError('INVALID_STATE', 500, 'Unclaimed and admin encrypted copies do not match after redirect.');
        }
        if (!partById.has(gId) || !partById.has(recId)) {
          throw new VaultError('INVALID_STATE', 500, 'Invalid participant ID detected after redirect.');
        }
        if (gId === recId) {
          throw new VaultError('INVALID_STATE', 500, 'Self-assignment detected after redirect.');
        }
        givers.add(gId);
        recipients.add(recId);
        mapAfter.set(gId, recId);

        const part = partById.get(gId);
        const prev = beforeAssignByGiver.get(gId);
        if (part?.hasDrawn) {
          if (!prev || prev.recipientId !== recId) {
            throw new VaultError('INVALID_STATE', 500, "An already-drawn participant's assignment was unexpectedly modified.");
          }
          drawnPreservedCount += 1;
        }
      }

      if (givers.size !== partById.size || recipients.size !== partById.size) {
        throw new VaultError('INVALID_STATE', 500, 'One-to-one bijection violated after redirect.');
      }

      const aNewRecId = mapAfter.get(expectedParticipantAId);
      const aNewRec = aNewRecId ? partById.get(aNewRecId) : undefined;
      if (!aNewRec || aNewRec.genderStyle !== targetGender || aNewRec.id === expectedGiverOfAId) {
        throw new VaultError('INVALID_STATE', 500, 'New recipient does not match redirect criteria.');
      }

      // Simulate post-withdrawal cycle splicing around expectedParticipantAId (X -> A -> F becomes X -> F)
      const simMap = new Map<string, string>();
      for (const [gId, rId] of mapAfter.entries()) {
        if (gId === expectedParticipantAId) continue;
        simMap.set(gId, rId === expectedParticipantAId ? aNewRec.id : rId);
      }
      const simRecipients = new Set<string>();
      for (const [gId, rId] of simMap.entries()) {
        if (gId === rId || gId === expectedParticipantAId || rId === expectedParticipantAId) {
          throw new VaultError('INVALID_STATE', 500, 'Post-withdrawal splice would create a self-assignment.');
        }
        simRecipients.add(rId);
      }
      const postWithdrawalBijectionValid =
        simMap.size === partById.size - 1 && simRecipients.size === partById.size - 1;
      if (!postWithdrawalBijectionValid) {
        throw new VaultError('INVALID_STATE', 500, 'Post-withdrawal splice would break bijection.');
      }

      return {
        validBijection: true,
        zeroFixedPoints: true,
        drawnPreservedCount,
        postWithdrawalBijectionValid,
      };
    };

    const yId = aAssign.recipientId;
    const yPart = partById.get(yId);
    const drawnCount = Array.from(partById.values()).filter((p) => p.hasDrawn).length;

    if (yPart?.genderStyle === targetGender && yId !== giverOfAId) {
      const inv = verifyFullInvariants(assignRes.rows as Array<Record<string, unknown>>, participantId, giverOfAId);
      return {
        swapped: false,
        alreadyMatched: true,
        totalParticipants: partById.size,
        drawnCount,
        ...inv,
      };
    }

    // Build pool of undrawn givers Z -> F where F matches targetGender and swapping (A->F, Z->Y) stays valid
    const allSafeCandidates: Array<{ zId: string; fId: string; avoidsTwoCycle: boolean }> = [];
    for (const [zId, zAssign] of beforeAssignByGiver.entries()) {
      const zPart = partById.get(zId);
      if (!zPart || zPart.hasDrawn || zAssign.claimedAt !== null) continue;
      if (zId === participantId || zId === yId) continue;

      const fId = zAssign.recipientId;
      const fPart = partById.get(fId);
      if (!fPart || fPart.genderStyle !== targetGender) continue;
      if (fId === participantId || fId === yId || fId === giverOfAId) continue;

      const fTargetId = beforeAssignByGiver.get(fId)?.recipientId;
      allSafeCandidates.push({
        zId,
        fId,
        avoidsTwoCycle: fTargetId !== giverOfAId,
      });
    }

    if (allSafeCandidates.length === 0) {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'No eligible undrawn recipient remains for safe redirection.'
      );
    }

    const noTwoCyclePool = allSafeCandidates.filter((c) => c.avoidsTwoCycle);
    const pool = noTwoCyclePool.length > 0 ? noTwoCyclePool : allSafeCandidates;
    const picked = pool[crypto.randomInt(0, pool.length)];

    const encF = encryptCompact(appKey, picked.fId);
    const tagF = makeUnclaimedTag(mode, eventRound, picked.fId);
    const encY = encryptCompact(appKey, yId);
    const tagY = makeUnclaimedTag(mode, eventRound, yId);

    // Clear unclaimed_recipient_tag on both undrawn rows first to avoid unique index conflicts
    await tx.execute({
      sql: `UPDATE assignments
            SET unclaimed_recipient_tag = NULL
            WHERE mode = ? AND giver_id IN (?, ?) AND claimed_at IS NULL`,
      args: [mode, participantId, picked.zId],
    });

    const updARes = await tx.execute({
      sql: `UPDATE assignments
            SET unclaimed_recipient_enc = ?, unclaimed_recipient_tag = ?, admin_recipient_enc = ?
            WHERE mode = ? AND giver_id = ? AND claimed_at IS NULL`,
      args: [encF, tagF, encF, mode, participantId],
    });
    const updZRes = await tx.execute({
      sql: `UPDATE assignments
            SET unclaimed_recipient_enc = ?, unclaimed_recipient_tag = ?, admin_recipient_enc = ?
            WHERE mode = ? AND giver_id = ? AND claimed_at IS NULL`,
      args: [encY, tagY, encY, mode, picked.zId],
    });

    if (updARes.rowsAffected !== 1 || updZRes.rowsAffected !== 1) {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Draw state changed concurrently during operation. Please try again.'
      );
    }

    const afterRes = await tx.execute({
      sql: `SELECT id, giver_id, unclaimed_recipient_enc, admin_recipient_enc, claimed_at
            FROM assignments WHERE mode = ?`,
      args: [mode],
    });
    const inv = verifyFullInvariants(
      afterRes.rows as Array<Record<string, unknown>>,
      participantId,
      giverOfAId
    );

    return {
      swapped: true,
      alreadyMatched: false,
      totalParticipants: partById.size,
      drawnCount,
      ...inv,
    };
  });
}

function alignWithoutSelfMatch(givers: string[], pool: string[]): string[] {
  const n = givers.length;
  if (n < 2 || n !== pool.length) {
    throw new VaultError('INVALID_STATE', 409, 'Not enough undrawn participants to reshuffle.');
  }
  if (n === 2) {
    const validOrders: Array<[string, string]> = [];
    if (pool[0] !== givers[0] && pool[1] !== givers[1]) validOrders.push([pool[0], pool[1]]);
    if (pool[1] !== givers[0] && pool[0] !== givers[1]) validOrders.push([pool[1], pool[0]]);
    if (validOrders.length === 0) {
      throw new VaultError('INVALID_STATE', 409, 'Cannot reshuffle remaining participants without a self-assignment.');
    }
    return validOrders[crypto.randomInt(0, validOrders.length)];
  }

  for (let attempt = 0; attempt < 2000; attempt++) {
    const arr = [...pool];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.every((r, idx) => r !== givers[idx])) {
      return arr;
    }
  }

  throw new VaultError('INVALID_STATE', 409, 'Could not find a valid derangement for the remaining participants.');
}

/**
 * Uniformly reshuffles recipients ONLY among currently undrawn participants
 * (`has_drawn = 0 AND claimed_at IS NULL`), preserving all already-drawn
 * assignments and guaranteeing exact bijection with zero self-matches.
 */
export async function reshuffleUndrawnAssignments(
  mode: AppMode,
  ctx: DbContext = getDbContext()
): Promise<ReshuffleUndrawnResult> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    if (!cfg || String(cfg.status) !== 'open') {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Can only reshuffle undrawn assignments while the event is open.'
      );
    }
    const eventRound = Number(cfg.event_round);

    const [partRes, assignRes] = await Promise.all([
      tx.execute({
        sql: 'SELECT id, has_drawn FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: [mode],
      }),
      tx.execute({
        sql: `SELECT id, giver_id, unclaimed_recipient_enc, admin_recipient_enc, claimed_at
              FROM assignments WHERE mode = ?`,
        args: [mode],
      }),
    ]);

    const partById = new Map<string, boolean>();
    for (const row of partRes.rows) {
      partById.set(String(row.id), Boolean(Number(row.has_drawn)));
    }

    const appKey = getAppEncryptionKey();
    const drawnBefore = new Map<string, string>();
    const undrawnGivers: string[] = [];
    const undrawnRecipients: string[] = [];

    for (const row of assignRes.rows) {
      const gid = String(row.giver_id);
      const hasDrawn = partById.get(gid) ?? false;
      const isClaimed = row.claimed_at !== null && row.claimed_at !== undefined;
      const enc = row.unclaimed_recipient_enc ?? row.admin_recipient_enc;
      if (!enc) {
        throw new VaultError('INVALID_STATE', 500, 'Missing encrypted pairing data.');
      }
      const rid = decryptCompact(appKey, String(enc));
      if (hasDrawn || isClaimed) {
        drawnBefore.set(gid, rid);
      } else {
        undrawnGivers.push(gid);
        undrawnRecipients.push(rid);
      }
    }

    if (undrawnGivers.length < 2) {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'At least 2 undrawn participants are required to reshuffle.'
      );
    }

    const shuffled = alignWithoutSelfMatch(undrawnGivers, undrawnRecipients);

    // Clear unclaimed_recipient_tag first to avoid transient unique collisions
    const placeholders = undrawnGivers.map(() => '?').join(', ');
    await tx.execute({
      sql: `UPDATE assignments
            SET unclaimed_recipient_tag = NULL
            WHERE mode = ? AND giver_id IN (${placeholders}) AND claimed_at IS NULL`,
      args: [mode, ...undrawnGivers],
    });

    for (let i = 0; i < undrawnGivers.length; i++) {
      const gid = undrawnGivers[i];
      const newRid = shuffled[i];
      const newEnc = encryptCompact(appKey, newRid);
      const newTag = makeUnclaimedTag(mode, eventRound, newRid);
      const res = await tx.execute({
        sql: `UPDATE assignments
              SET unclaimed_recipient_enc = ?, unclaimed_recipient_tag = ?, admin_recipient_enc = ?
              WHERE mode = ? AND giver_id = ? AND claimed_at IS NULL`,
        args: [newEnc, newTag, newEnc, mode, gid],
      });
      if (res.rowsAffected !== 1) {
        throw new VaultError(
          'INVALID_STATE',
          409,
          'Draw state changed concurrently during reshuffle. Please try again.'
        );
      }
    }

    const afterRes = await tx.execute({
      sql: `SELECT giver_id, unclaimed_recipient_enc, admin_recipient_enc, claimed_at
            FROM assignments WHERE mode = ?`,
      args: [mode],
    });

    const givers = new Set<string>();
    const recipients = new Set<string>();
    let drawnPreservedCount = 0;

    for (const r of afterRes.rows) {
      const gid = String(r.giver_id);
      const encAfter = r.admin_recipient_enc ?? r.unclaimed_recipient_enc;
      if (!encAfter) {
        throw new VaultError('INVALID_STATE', 500, 'Missing pairing data after reshuffle.');
      }
      const rid = decryptCompact(appKey, String(encAfter));
      if (r.unclaimed_recipient_enc && decryptCompact(appKey, String(r.unclaimed_recipient_enc)) !== rid) {
        throw new VaultError('INVALID_STATE', 500, 'Unclaimed and admin encrypted copies do not match.');
      }
      if (!partById.has(gid) || !partById.has(rid)) {
        throw new VaultError('INVALID_STATE', 500, 'Invalid participant ID after reshuffle.');
      }
      if (gid === rid) {
        throw new VaultError('INVALID_STATE', 500, 'Self-assignment detected after reshuffle.');
      }
      givers.add(gid);
      recipients.add(rid);

      if (drawnBefore.has(gid)) {
        if (drawnBefore.get(gid) !== rid) {
          throw new VaultError('INVALID_STATE', 500, "An already-drawn participant's assignment changed.");
        }
        drawnPreservedCount += 1;
      }
    }

    if (givers.size !== partById.size || recipients.size !== partById.size) {
      throw new VaultError('INVALID_STATE', 500, 'One-to-one bijection invariant violated.');
    }

    return {
      totalParticipants: partById.size,
      drawnCount: drawnBefore.size,
      reshuffledUndrawnCount: undrawnGivers.length,
      validBijection: true,
      zeroFixedPoints: true,
      drawnPreservedCount,
    };
  });
}

/**
 * Inserts a brand-new latecomer participant between an exact existing pair
 * (`giverId -> recipientId` becomes `giverId -> newParticipant -> recipientId`),
 * resetting only `giverId`'s draw status/session so `giverId` and `newParticipant`
 * draw cleanly while preserving every other participant's pairing and avatar.
 */
export async function spliceParticipantBetweenPair(
  mode: AppMode,
  params: {
    fullName: string;
    characterConfigJson: string;
    giverId: string;
    recipientId: string;
    reopenEventIfClosed?: boolean;
  },
  ctx: DbContext = getDbContext()
): Promise<SpliceParticipantBetweenResult> {
  const { fullName, characterConfigJson, giverId, recipientId, reopenEventIfClosed = false } =
    params;
  const trimmedName = fullName.trim();
  if (!trimmedName) {
    throw new VaultError('INVALID_STATE', 400, 'New participant name cannot be empty.');
  }
  if (giverId === recipientId) {
    throw new VaultError('INVALID_STATE', 400, 'Giver and recipient must be different participants.');
  }

  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const cfg = cfgRes.rows[0];
    const currentStatus = String(cfg?.status ?? '');
    if (!cfg || (currentStatus !== 'open' && currentStatus !== 'closed')) {
      throw new VaultError(
        'INVALID_STATE',
        409,
        'Can only splice a participant between a pair when the event is open or closed.'
      );
    }
    const eventRound = Number(cfg.event_round);

    const [partRes, assignRes] = await Promise.all([
      tx.execute({
        sql: 'SELECT id, full_name, has_drawn, character_config_json FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: [mode],
      }),
      tx.execute({
        sql: `SELECT id, giver_id, unclaimed_recipient_enc, admin_recipient_enc, claimed_at
              FROM assignments WHERE mode = ?`,
        args: [mode],
      }),
    ]);

    const partBefore = new Map<
      string,
      { id: string; fullName: string; hasDrawn: boolean; characterConfigJson: string }
    >();
    let maxSortOrder = 0;
    for (const row of partRes.rows) {
      const name = String(row.full_name);
      if (name.toLowerCase() === trimmedName.toLowerCase()) {
        throw new VaultError('ALREADY_DRAWN', 409, 'This participant is already on the roster.');
      }
      partBefore.set(String(row.id), {
        id: String(row.id),
        fullName: name,
        hasDrawn: Boolean(Number(row.has_drawn)),
        characterConfigJson: String(row.character_config_json),
      });
      maxSortOrder += 1;
    }

    if (!partBefore.has(giverId) || !partBefore.has(recipientId)) {
      throw new VaultError('NOT_FOUND', 404, 'Specified giver or recipient not found.');
    }

    const appKey = getAppEncryptionKey();
    const assignBefore = new Map<string, { recipientId: string; assignId: string }>();
    for (const row of assignRes.rows) {
      const gId = String(row.giver_id);
      const enc = row.admin_recipient_enc ?? row.unclaimed_recipient_enc;
      if (!enc) {
        throw new VaultError('INVALID_STATE', 500, 'Missing encrypted pairing data for the target pair.');
      }
      assignBefore.set(gId, {
        recipientId: decryptCompact(appKey, String(enc)),
        assignId: String(row.id),
      });
    }

    const giverAssign = assignBefore.get(giverId);
    if (!giverAssign || giverAssign.recipientId !== recipientId) {
      throw new VaultError(
        'INVALID_STATE',
        409,
        "The giver's current assignment does not match the specified recipient."
      );
    }

    const now = Date.now();
    const newId = crypto.randomUUID();
    const newEncRec = encryptCompact(appKey, recipientId);
    const newTagRec = makeUnclaimedTag(mode, eventRound, recipientId);
    const giverEncNew = encryptCompact(appKey, newId);
    const giverTagNew = makeUnclaimedTag(mode, eventRound, newId);

    // 1. Insert new participant
    await tx.execute({
      sql: `INSERT INTO participants (id, mode, full_name, normalized_name, sort_order, character_config_json, has_drawn, ticket_confirmed, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      args: [
        newId,
        mode,
        trimmedName,
        normalizeVietnamese(trimmedName),
        maxSortOrder,
        characterConfigJson,
        now,
        now,
      ],
    });

    // 2. Clear giver's unclaimed tag first to prevent unique collisions
    await tx.execute({
      sql: 'UPDATE assignments SET unclaimed_recipient_tag = NULL WHERE mode = ? AND giver_id = ?',
      args: [mode, giverId],
    });

    // 3. Re-point giver -> newId and reset giver's draw + session (preserving character_config_json!)
    await tx.execute({
      sql: `UPDATE assignments
            SET unclaimed_recipient_enc = ?,
                unclaimed_recipient_tag = ?,
                admin_recipient_enc = ?,
                sealed_recipient_ct = NULL,
                sealed_iv = NULL,
                sealed_tag = NULL,
                seal_salt = NULL,
                auth_salt = NULL,
                recovery_code_hash = NULL,
                claimed_at = NULL
            WHERE mode = ? AND giver_id = ?`,
      args: [giverEncNew, giverTagNew, giverEncNew, mode, giverId],
    });
    await tx.execute({
      sql: `UPDATE participants
            SET has_drawn = 0, drawn_at = NULL, ticket_confirmed = 0, updated_at = ?
            WHERE mode = ? AND id = ?`,
      args: [now, mode, giverId],
    });
    await tx.execute({
      sql: 'DELETE FROM participant_sessions WHERE mode = ? AND participant_id = ?',
      args: [mode, giverId],
    });

    // 4. Insert newId -> recipientId
    await tx.execute({
      sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [crypto.randomUUID(), mode, newId, newEncRec, newTagRec, newEncRec],
    });

    // 5. Reopen event if requested and currently closed
    let finalStatus = currentStatus;
    if (reopenEventIfClosed && currentStatus === 'closed') {
      await tx.execute({
        sql: `UPDATE event_config SET status = 'open', closed_at = NULL, updated_at = ? WHERE mode = ?`,
        args: [now, mode],
      });
      finalStatus = 'open';
    }

    // 6. Verify full bijection, zero self-matches, exact spliced chain, and zero drift on all others
    const [afterPartRes, afterAssignRes] = await Promise.all([
      tx.execute({
        sql: 'SELECT id, has_drawn, character_config_json FROM participants WHERE mode = ?',
        args: [mode],
      }),
      tx.execute({
        sql: 'SELECT giver_id, unclaimed_recipient_enc, admin_recipient_enc FROM assignments WHERE mode = ?',
        args: [mode],
      }),
    ]);

    const expectedTotal = partBefore.size + 1;
    const allAfterIds = new Set<string>();
    let drawnCount = 0;
    for (const r of afterPartRes.rows) {
      const pid = String(r.id);
      allAfterIds.add(pid);
      const hasDrawn = Boolean(Number(r.has_drawn));
      if (hasDrawn) drawnCount += 1;

      if (pid !== newId && pid !== giverId) {
        const prev = partBefore.get(pid);
        if (!prev || prev.hasDrawn !== hasDrawn || prev.characterConfigJson !== String(r.character_config_json)) {
          throw new VaultError('INVALID_STATE', 500, 'Unexpected modification detected on another participant.');
        }
      } else if (pid === giverId) {
        const prev = partBefore.get(pid);
        if (!prev || prev.characterConfigJson !== String(r.character_config_json)) {
          throw new VaultError('INVALID_STATE', 500, "The giver's avatar was unexpectedly modified.");
        }
      }
    }

    const givers = new Set<string>();
    const recipients = new Set<string>();
    const mapAfter = new Map<string, string>();
    let othersPreservedCount = 0;

    for (const r of afterAssignRes.rows) {
      const gId = String(r.giver_id);
      const encAfter = r.admin_recipient_enc ?? r.unclaimed_recipient_enc;
      if (!encAfter) {
        throw new VaultError('INVALID_STATE', 500, 'Missing encrypted pairing data after splice.');
      }
      const rId = decryptCompact(appKey, String(encAfter));
      if (!allAfterIds.has(gId) || !allAfterIds.has(rId) || gId === rId) {
        throw new VaultError('INVALID_STATE', 500, 'Invalid pairing cycle after splice.');
      }
      givers.add(gId);
      recipients.add(rId);
      mapAfter.set(gId, rId);

      if (gId !== giverId && gId !== newId) {
        const prev = assignBefore.get(gId);
        if (!prev || prev.recipientId !== rId) {
          throw new VaultError('INVALID_STATE', 500, "Another participant's assignment was altered.");
        }
        othersPreservedCount += 1;
      }
    }

    if (
      allAfterIds.size !== expectedTotal ||
      givers.size !== expectedTotal ||
      recipients.size !== expectedTotal ||
      mapAfter.get(giverId) !== newId ||
      mapAfter.get(newId) !== recipientId
    ) {
      throw new VaultError('INVALID_STATE', 500, 'Bijection or splice chain invariant failed.');
    }

    return {
      participantId: newId,
      fullName: trimmedName,
      totalParticipants: expectedTotal,
      drawnCount,
      eventStatus: finalStatus,
      validBijection: true,
      zeroFixedPoints: true,
      othersPreservedCount,
    };
  });
}

async function createClaimCryptoBundle() {
  const recoveryCode = generateRecoveryCode();
  const authSalt = randomBytesHex(16);
  const sealSalt = randomBytesHex(16);
  const [recoveryCodeHash, wrappingKey] = await Promise.all([
    deriveScryptHex(recoveryCode, authSalt),
    deriveScryptKey(recoveryCode, sealSalt),
  ]);
  const sid = crypto.randomUUID();
  const rawToken = randomBytesHex(32);
  const tokenHash = sha256Hex(rawToken);
  return {
    recoveryCode,
    authSalt,
    sealSalt,
    recoveryCodeHash,
    wrappingKey,
    sid,
    rawToken,
    tokenHash,
  };
}

/**
 * Atomically claims a participant's Secret Santa draw, cryptographically seals
 * the recipient under a key derived from their personal recovery code, and erases
 * the server-readable unclaimed copy permanently.
 */
export async function claimDraw(
  params: {
    mode: AppMode;
    participantId: string;
    existingSession: ParticipantSessionCookiePayload | null;
    existingPendingTicket: PendingTicketCookiePayload | null;
  },
  ctx: DbContext = getDbContext()
): Promise<ClaimDrawResult> {
  const { mode, participantId, existingSession, existingPendingTicket } = params;

  const lookupRes = await ctx.client.execute({
    sql: `SELECT
            e.status AS event_status,
            e.event_round AS event_round,
            g.id AS g_id,
            g.full_name AS g_full_name,
            g.character_config_json AS g_character_config_json,
            g.has_drawn AS g_has_drawn,
            g.ticket_confirmed AS g_ticket_confirmed,
            a.id AS assign_id,
            a.unclaimed_recipient_enc AS unclaimed_recipient_enc,
            a.sealed_recipient_ct AS sealed_recipient_ct,
            a.sealed_iv AS sealed_iv,
            a.sealed_tag AS sealed_tag
          FROM event_config e
          LEFT JOIN participants g ON g.mode = e.mode AND g.id = ?
          LEFT JOIN assignments a ON a.mode = e.mode AND a.giver_id = g.id
          WHERE e.mode = ?
          LIMIT 1`,
    args: [participantId, mode],
  });

  const row = lookupRes.rows[0];
  if (!row || String(row.event_status) !== 'open') {
    throw new VaultError(
      'EVENT_NOT_OPEN',
      409,
      'The Secret Santa draw is not currently open or has already ended.'
    );
  }
  const eventRound = Number(row.event_round);

  if (!row.g_id) {
    throw new VaultError('NOT_FOUND', 404, 'Participant name not found on the roster.');
  }
  if (!row.assign_id) {
    throw new VaultError(
      'INVALID_STATE',
      500,
      'No pairing found for this participant.'
    );
  }

  const giverRow = {
    id: row.g_id,
    full_name: row.g_full_name,
    character_config_json: row.g_character_config_json,
    has_drawn: row.g_has_drawn,
  };
  const hasDrawn = Boolean(Number(row.g_has_drawn));
  const ticketConfirmed = Boolean(Number(row.g_ticket_confirmed));

  if (hasDrawn) {
    if (
      existingSession &&
      existingSession.mode === mode &&
      existingSession.eventRound === eventRound &&
      existingSession.participantId === participantId
    ) {
      const sessRes = await ctx.client.execute({
        sql: `SELECT id, expires_at FROM participant_sessions
              WHERE id = ? AND mode = ? AND event_round = ? AND participant_id = ? AND token_hash = ? LIMIT 1`,
        args: [
          existingSession.sid,
          mode,
          eventRound,
          participantId,
          sha256Hex(existingSession.token),
        ],
      });
      const sessRow = sessRes.rows[0];
      if (sessRow && Number(sessRow.expires_at) > Date.now() && row.sealed_recipient_ct) {
        const wrappingKey = Buffer.from(existingSession.wrappingKeyBase64, 'base64url');
        const decryptedJson = decryptAesGcm(wrappingKey, {
          ct: String(row.sealed_recipient_ct),
          iv: String(row.sealed_iv),
          tag: String(row.sealed_tag),
        });
        const { recipientId } = JSON.parse(decryptedJson) as { recipientId: string };

        const recRes = await ctx.client.execute({
          sql: `SELECT id, full_name, character_config_json, has_drawn
                FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
          args: [recipientId, mode],
        });
        const recRow = recRes.rows[0];
        if (!recRow) {
          throw new VaultError('NOT_FOUND', 404, 'Recipient information not found.');
        }

        const hasPendingTicket =
          !ticketConfirmed &&
          existingPendingTicket !== null &&
          existingPendingTicket.mode === mode &&
          existingPendingTicket.eventRound === eventRound &&
          existingPendingTicket.participantId === participantId;

        return {
          idempotent: true,
          giver: rowToParticipant(giverRow),
          recipient: rowToParticipant(recRow),
          ticketPending: hasPendingTicket,
          recoveryCode: hasPendingTicket ? existingPendingTicket.code : undefined,
          sessionCookiePayload: existingSession,
          pendingTicketCookiePayload: hasPendingTicket ? existingPendingTicket : undefined,
        };
      }
    }

    throw new VaultError(
      'ALREADY_DRAWN',
      409,
      'This participant has already drawn. If this is you, choose "View My Secret" and enter your recovery code.'
    );
  }

  if (!row.unclaimed_recipient_enc) {
    throw new VaultError('INVALID_STATE', 409, 'This draw has already been claimed.');
  }

  const appKey = getAppEncryptionKey();
  const recipientId = decryptCompact(appKey, String(row.unclaimed_recipient_enc));

  const [recRes, cryptoBundle] = await Promise.all([
    ctx.client.execute({
      sql: `SELECT id, full_name, character_config_json, has_drawn
            FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
      args: [recipientId, mode],
    }),
    createClaimCryptoBundle(),
  ]);

  const recRow = recRes.rows[0];
  if (!recRow) {
    throw new VaultError('NOT_FOUND', 404, 'Recipient information not found.');
  }

  const {
    recoveryCode,
    authSalt,
    sealSalt,
    recoveryCodeHash,
    wrappingKey,
    sid,
    rawToken,
    tokenHash,
  } = cryptoBundle;

  const sealed = encryptAesGcm(wrappingKey, JSON.stringify({ recipientId }));
  const now = Date.now();
  const expiresAt = now + 1000 * 60 * 60 * 24 * 60; // 60 days
  const assignId = String(row.assign_id);

  // Commit atomically in ONE single round-trip (zero interactive write lock held across network)
  const batchRes = await withDbWriteLock(ctx, () =>
    runWithBusyRetry(() =>
      ctx.client.batch(
        [
          {
            sql: `UPDATE assignments
                  SET unclaimed_recipient_enc = NULL,
                      unclaimed_recipient_tag = NULL,
                      sealed_recipient_ct = ?,
                      sealed_iv = ?,
                      sealed_tag = ?,
                      seal_salt = ?,
                      auth_salt = ?,
                      recovery_code_hash = ?,
                      claimed_at = ?
                  WHERE id = ?
                    AND claimed_at IS NULL
                    AND unclaimed_recipient_enc IS NOT NULL
                    AND EXISTS (
                      SELECT 1 FROM event_config
                      WHERE mode = ? AND status = 'open' AND event_round = ?
                    )`,
            args: [
              sealed.ct,
              sealed.iv,
              sealed.tag,
              sealSalt,
              authSalt,
              recoveryCodeHash,
              now,
              assignId,
              mode,
              eventRound,
            ],
          },
          {
            sql: `UPDATE participants
                  SET has_drawn = 1, drawn_at = ?, ticket_confirmed = 0, updated_at = ?
                  WHERE id = ? AND mode = ? AND has_drawn = 0
                    AND EXISTS (
                      SELECT 1 FROM assignments WHERE id = ? AND auth_salt = ?
                    )`,
            args: [now, now, participantId, mode, assignId, authSalt],
          },
          {
            sql: `INSERT INTO participant_sessions (id, mode, event_round, participant_id, token_hash, created_at, expires_at)
                  SELECT ?, ?, ?, ?, ?, ?, ?
                  WHERE EXISTS (
                    SELECT 1 FROM assignments WHERE id = ? AND auth_salt = ?
                  )`,
            args: [sid, mode, eventRound, participantId, tokenHash, now, expiresAt, assignId, authSalt],
          },
        ],
        'write'
      )
    )
  );

  if (batchRes[0]?.rowsAffected !== 1 || batchRes[1]?.rowsAffected !== 1) {
    throw new VaultError(
      'ALREADY_DRAWN',
      409,
      'This participant has already drawn. If this is you, choose "View My Secret" and enter your recovery code.'
    );
  }

  const sessionCookiePayload: ParticipantSessionCookiePayload = {
    sid,
    mode,
    eventRound,
    participantId,
    token: rawToken,
    wrappingKeyBase64: wrappingKey.toString('base64url'),
  };

  const pendingTicketCookiePayload: PendingTicketCookiePayload = {
    mode,
    eventRound,
    participantId,
    code: recoveryCode,
  };

  return {
    idempotent: false,
    giver: { ...rowToParticipant(giverRow), hasDrawn: true },
    recipient: rowToParticipant(recRow),
    ticketPending: true,
    recoveryCode,
    sessionCookiePayload,
    pendingTicketCookiePayload,
  };
}

export async function getRevealedRecipientForSession(
  params: {
    mode: AppMode;
    sessionPayload: ParticipantSessionCookiePayload;
    pendingTicketPayload: PendingTicketCookiePayload | null;
  },
  ctx: DbContext = getDbContext()
): Promise<{
  giver: PublicParticipantView;
  recipient: PublicParticipantView;
  ticketPending: boolean;
  recoveryCode?: string;
} | null> {
  const { mode, sessionPayload, pendingTicketPayload } = params;
  if (sessionPayload.mode !== mode) return null;

  const cfgRes = await ctx.client.execute({
    sql: 'SELECT event_round FROM event_config WHERE mode = ? LIMIT 1',
    args: [mode],
  });
  const cfg = cfgRes.rows[0];
  if (!cfg || Number(cfg.event_round) !== sessionPayload.eventRound) {
    return null;
  }

  const sessRes = await ctx.client.execute({
    sql: `SELECT id, expires_at FROM participant_sessions
          WHERE id = ? AND mode = ? AND event_round = ? AND participant_id = ? AND token_hash = ? LIMIT 1`,
    args: [
      sessionPayload.sid,
      mode,
      sessionPayload.eventRound,
      sessionPayload.participantId,
      sha256Hex(sessionPayload.token),
    ],
  });
  const sessRow = sessRes.rows[0];
  if (!sessRow || Number(sessRow.expires_at) <= Date.now()) {
    return null;
  }

  const giverRes = await ctx.client.execute({
    sql: `SELECT id, full_name, character_config_json, has_drawn, ticket_confirmed
          FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
    args: [sessionPayload.participantId, mode],
  });
  const giverRow = giverRes.rows[0];
  if (!giverRow || !Number(giverRow.has_drawn)) return null;

  const assignRes = await ctx.client.execute({
    sql: `SELECT sealed_recipient_ct, sealed_iv, sealed_tag
          FROM assignments WHERE mode = ? AND giver_id = ? LIMIT 1`,
    args: [mode, sessionPayload.participantId],
  });
  const assignRow = assignRes.rows[0];
  if (!assignRow || !assignRow.sealed_recipient_ct) return null;

  try {
    const wrappingKey = Buffer.from(sessionPayload.wrappingKeyBase64, 'base64url');
    const decryptedJson = decryptAesGcm(wrappingKey, {
      ct: String(assignRow.sealed_recipient_ct),
      iv: String(assignRow.sealed_iv),
      tag: String(assignRow.sealed_tag),
    });
    const { recipientId } = JSON.parse(decryptedJson) as { recipientId: string };

    const recRes = await ctx.client.execute({
      sql: `SELECT id, full_name, character_config_json, has_drawn
            FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
      args: [recipientId, mode],
    });
    const recRow = recRes.rows[0];
    if (!recRow) return null;

    const ticketConfirmed = Boolean(Number(giverRow.ticket_confirmed));
    const hasPending =
      !ticketConfirmed &&
      pendingTicketPayload !== null &&
      pendingTicketPayload.mode === mode &&
      pendingTicketPayload.eventRound === sessionPayload.eventRound &&
      pendingTicketPayload.participantId === sessionPayload.participantId;

    return {
      giver: rowToParticipant(giverRow),
      recipient: rowToParticipant(recRow),
      ticketPending: hasPending,
      recoveryCode: hasPending ? pendingTicketPayload.code : undefined,
    };
  } catch {
    return null;
  }
}

export async function confirmTicket(
  mode: AppMode,
  sessionPayload: ParticipantSessionCookiePayload,
  ctx: DbContext = getDbContext()
): Promise<void> {
  if (sessionPayload.mode !== mode) {
    throw new VaultError('UNAUTHORIZED', 401, 'Invalid session.');
  }

  await runWriteTx(ctx, async (tx) => {
    const sessRes = await tx.execute({
      sql: `SELECT id, expires_at FROM participant_sessions
            WHERE id = ? AND mode = ? AND event_round = ? AND participant_id = ? AND token_hash = ? LIMIT 1`,
      args: [
        sessionPayload.sid,
        mode,
        sessionPayload.eventRound,
        sessionPayload.participantId,
        sha256Hex(sessionPayload.token),
      ],
    });
    const sessRow = sessRes.rows[0];
    if (!sessRow || Number(sessRow.expires_at) <= Date.now()) {
      throw new VaultError('UNAUTHORIZED', 401, 'Your session has expired.');
    }

    await tx.execute({
      sql: 'UPDATE participants SET ticket_confirmed = 1, updated_at = ? WHERE id = ? AND mode = ?',
      args: [Date.now(), sessionPayload.participantId, mode],
    });
  });
}

export async function changeRecoveryCode(
  params: {
    mode: AppMode;
    sessionPayload: ParticipantSessionCookiePayload;
    newCode?: string;
    generateRandom?: boolean;
  },
  ctx: DbContext = getDbContext()
): Promise<{
  newCode: string;
  updatedSessionPayload: ParticipantSessionCookiePayload;
  updatedPendingTicketPayload?: PendingTicketCookiePayload;
}> {
  const { mode, sessionPayload, newCode, generateRandom } = params;
  if (sessionPayload.mode !== mode) {
    throw new VaultError('UNAUTHORIZED', 401, 'Invalid session.');
  }

  return runWriteTx(ctx, async (tx) => {
    const sessRes = await tx.execute({
      sql: `SELECT id, expires_at FROM participant_sessions
            WHERE id = ? AND mode = ? AND event_round = ? AND participant_id = ? AND token_hash = ? LIMIT 1`,
      args: [
        sessionPayload.sid,
        mode,
        sessionPayload.eventRound,
        sessionPayload.participantId,
        sha256Hex(sessionPayload.token),
      ],
    });
    const sessRow = sessRes.rows[0];
    if (!sessRow || Number(sessRow.expires_at) <= Date.now()) {
      throw new VaultError('UNAUTHORIZED', 401, 'Your session has expired.');
    }

    const giverRes = await tx.execute({
      sql: `SELECT id, full_name, ticket_confirmed FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
      args: [sessionPayload.participantId, mode],
    });
    const giverRow = giverRes.rows[0];
    if (!giverRow) {
      throw new VaultError('NOT_FOUND', 404, 'Participant not found.');
    }

    let finalCode: string;
    if (generateRandom) {
      finalCode = generateRecoveryCode();
    } else {
      const check = validateCustomRecoveryCode(newCode ?? '', String(giverRow.full_name));
      if (!check.ok) {
        throw new VaultError('INVALID_CODE', 400, check.error);
      }
      finalCode = check.code;
    }

    const assignRes = await tx.execute({
      sql: `SELECT id, sealed_recipient_ct, sealed_iv, sealed_tag
            FROM assignments WHERE mode = ? AND giver_id = ? LIMIT 1`,
      args: [mode, sessionPayload.participantId],
    });
    const assignRow = assignRes.rows[0];
    if (!assignRow || !assignRow.sealed_recipient_ct) {
      throw new VaultError('INVALID_STATE', 409, 'This draw has not been sealed yet.');
    }

    const oldWrappingKey = Buffer.from(sessionPayload.wrappingKeyBase64, 'base64url');
    const decryptedJson = decryptAesGcm(oldWrappingKey, {
      ct: String(assignRow.sealed_recipient_ct),
      iv: String(assignRow.sealed_iv),
      tag: String(assignRow.sealed_tag),
    });

    const newAuthSalt = randomBytesHex(16);
    const newSealSalt = randomBytesHex(16);
    const newHash = await deriveScryptHex(finalCode, newAuthSalt);
    const newWrappingKey = await deriveScryptKey(finalCode, newSealSalt);
    const reSealed = encryptAesGcm(newWrappingKey, decryptedJson);

    await tx.execute({
      sql: `UPDATE assignments
            SET sealed_recipient_ct = ?,
                sealed_iv = ?,
                sealed_tag = ?,
                seal_salt = ?,
                auth_salt = ?,
                recovery_code_hash = ?
            WHERE id = ?`,
      args: [
        reSealed.ct,
        reSealed.iv,
        reSealed.tag,
        newSealSalt,
        newAuthSalt,
        newHash,
        String(assignRow.id),
      ],
    });

    const updatedSessionPayload: ParticipantSessionCookiePayload = {
      ...sessionPayload,
      wrappingKeyBase64: newWrappingKey.toString('base64url'),
    };

    const ticketConfirmed = Boolean(Number(giverRow.ticket_confirmed));
    const updatedPendingTicketPayload = !ticketConfirmed
      ? {
          mode,
          eventRound: sessionPayload.eventRound,
          participantId: sessionPayload.participantId,
          code: finalCode,
        }
      : undefined;

    return {
      newCode: finalCode,
      updatedSessionPayload,
      updatedPendingTicketPayload,
    };
  });
}

const RECOVER_MAX_ATTEMPTS = 5;
const RECOVER_WINDOW_MS = 15 * 60 * 1000;

export async function recoverWithCode(
  params: {
    mode: AppMode;
    participantId: string;
    rawCode: string;
    ipHash: string;
  },
  ctx: DbContext = getDbContext()
): Promise<{
  giver: PublicParticipantView;
  recipient: PublicParticipantView;
  sessionCookiePayload: ParticipantSessionCookiePayload;
}> {
  const { mode, participantId, rawCode, ipHash } = params;
  const rateKey = `recover:${mode}:${participantId}:${ipHash}`;
  const targetRateKey = `recover_target:${mode}:${participantId}`;
  const TARGET_MAX_ATTEMPTS = 15;
  const DUMMY_SALT = '000102030405060708090a0b0c0d0e0f';

  const [rateStatus, targetRateStatus] = await Promise.all([
    checkRateLimit(rateKey, RECOVER_MAX_ATTEMPTS, RECOVER_WINDOW_MS, ctx),
    checkRateLimit(targetRateKey, TARGET_MAX_ATTEMPTS, RECOVER_WINDOW_MS, ctx),
  ]);
  if (!rateStatus.allowed || !targetRateStatus.allowed) {
    const retrySec = Math.max(rateStatus.retryAfterSeconds, targetRateStatus.retryAfterSeconds);
    throw new VaultError(
      'RATE_LIMITED',
      429,
      `Too many incorrect recovery code attempts. Please try again in about ${Math.ceil(retrySec / 60)} minute(s).`
    );
  }

  const cfgRes = await ctx.client.execute({
    sql: 'SELECT status, event_round FROM event_config WHERE mode = ? LIMIT 1',
    args: [mode],
  });
  const cfg = cfgRes.rows[0];
  if (!cfg || String(cfg.status) === 'draft') {
    throw new VaultError('INVALID_STATE', 409, 'Event is not open yet.');
  }
  const eventRound = Number(cfg.event_round);

  const code = canonicalizeRecoveryCode(rawCode);

  const giverRes = await ctx.client.execute({
    sql: `SELECT id, full_name, character_config_json, has_drawn
          FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
    args: [participantId, mode],
  });
  const giverRow = giverRes.rows[0];
  if (!giverRow || !Number(giverRow.has_drawn)) {
    // Run dummy scrypt to keep response timing consistent across existing and missing participants
    await deriveScryptHex(code, DUMMY_SALT);
    await Promise.all([
      incrementRateLimit(rateKey, RECOVER_WINDOW_MS, ctx),
      incrementRateLimit(targetRateKey, RECOVER_WINDOW_MS, ctx),
    ]);
    throw new VaultError(
      'INVALID_CODE',
      401,
      'Name or recovery code does not match. Please double-check and try again.'
    );
  }

  const assignRes = await ctx.client.execute({
    sql: `SELECT sealed_recipient_ct, sealed_iv, sealed_tag, seal_salt, auth_salt, recovery_code_hash
          FROM assignments WHERE mode = ? AND giver_id = ? LIMIT 1`,
    args: [mode, participantId],
  });
  const assignRow = assignRes.rows[0];
  if (!assignRow || !assignRow.recovery_code_hash || !assignRow.auth_salt || !assignRow.seal_salt) {
    await deriveScryptHex(code, DUMMY_SALT);
    await Promise.all([
      incrementRateLimit(rateKey, RECOVER_WINDOW_MS, ctx),
      incrementRateLimit(targetRateKey, RECOVER_WINDOW_MS, ctx),
    ]);
    throw new VaultError(
      'INVALID_CODE',
      401,
      'Name or recovery code does not match. Please double-check and try again.'
    );
  }

  const candidateHash = await deriveScryptHex(code, String(assignRow.auth_salt));
  if (!timingSafeEqualHex(candidateHash, String(assignRow.recovery_code_hash))) {
    await Promise.all([
      incrementRateLimit(rateKey, RECOVER_WINDOW_MS, ctx),
      incrementRateLimit(targetRateKey, RECOVER_WINDOW_MS, ctx),
    ]);
    throw new VaultError(
      'INVALID_CODE',
      401,
      'Name or recovery code does not match. Please double-check and try again.'
    );
  }

  // Verified — derive wrappingKey and decrypt sealed recipient
  const wrappingKey = await deriveScryptKey(code, String(assignRow.seal_salt));
  const decryptedJson = decryptAesGcm(wrappingKey, {
    ct: String(assignRow.sealed_recipient_ct),
    iv: String(assignRow.sealed_iv),
    tag: String(assignRow.sealed_tag),
  });
  const { recipientId } = JSON.parse(decryptedJson) as { recipientId: string };

  const recRes = await ctx.client.execute({
    sql: `SELECT id, full_name, character_config_json, has_drawn
          FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
    args: [recipientId, mode],
  });
  const recRow = recRes.rows[0];
  if (!recRow) {
    throw new VaultError('NOT_FOUND', 404, 'Recipient information not found.');
  }

  await resetRateLimit(rateKey, ctx);

  const now = Date.now();
  const sid = crypto.randomUUID();
  const rawToken = randomBytesHex(32);
  const expiresAt = now + 1000 * 60 * 60 * 24 * 60;

  await ctx.client.execute({
    sql: `INSERT INTO participant_sessions (id, mode, event_round, participant_id, token_hash, created_at, expires_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [sid, mode, eventRound, participantId, sha256Hex(rawToken), now, expiresAt],
  });

  return {
    giver: rowToParticipant(giverRow),
    recipient: rowToParticipant(recRow),
    sessionCookiePayload: {
      sid,
      mode,
      eventRound,
      participantId,
      token: rawToken,
      wrappingKeyBase64: wrappingKey.toString('base64url'),
    },
  };
}

/**
 * Resets an event back to Draft, incrementing event_round (invalidating old sessions)
 * and wiping assignments and draw statuses.
 */
export async function resetEvent(
  mode: AppMode,
  ctx: DbContext = getDbContext()
): Promise<{ eventRound: number }> {
  return runWriteTx(ctx, async (tx) => {
    const cfgRes = await tx.execute({
      sql: 'SELECT event_round FROM event_config WHERE mode = ? LIMIT 1',
      args: [mode],
    });
    const nextRound = Number(cfgRes.rows[0]?.event_round ?? 1) + 1;
    const now = Date.now();

    await tx.execute({ sql: 'DELETE FROM assignments WHERE mode = ?', args: [mode] });
    await tx.execute({ sql: 'DELETE FROM participant_sessions WHERE mode = ?', args: [mode] });
    await tx.execute({
      sql: 'UPDATE participants SET has_drawn = 0, drawn_at = NULL, ticket_confirmed = 0, updated_at = ? WHERE mode = ?',
      args: [now, mode],
    });
    await tx.execute({
      sql: `UPDATE event_config
            SET status = 'draft', event_round = ?, opened_at = NULL, closed_at = NULL, updated_at = ?
            WHERE mode = ?`,
      args: [nextRound, now, mode],
    });

    return { eventRound: nextRound };
  });
}

/**
 * Clones current live event_config + participants into the isolated sandbox
 * and opens the sandbox with a fresh random derangement.
 */
export async function resetSandboxFromLive(ctx: DbContext = getDbContext()): Promise<{ eventRound: number }> {
  const [liveCfgRes, sbCfgRes, livePartsRes] = await ctx.client.batch(
    [
      { sql: 'SELECT * FROM event_config WHERE mode = ? LIMIT 1', args: ['live'] },
      { sql: 'SELECT event_round FROM event_config WHERE mode = ? LIMIT 1', args: ['sandbox'] },
      {
        sql: 'SELECT full_name, normalized_name, sort_order, character_config_json FROM participants WHERE mode = ? ORDER BY sort_order ASC, created_at ASC',
        args: ['live'],
      },
    ],
    'read'
  );

  const liveCfg = liveCfgRes.rows[0];
  if (!liveCfg) {
    throw new VaultError('INVALID_STATE', 400, 'Live event data has not been initialized yet.');
  }

  const nextRound = Number(sbCfgRes.rows[0]?.event_round ?? 0) + 1;
  const now = Date.now();

  const writeStmts: Array<{ sql: string; args: Array<string | number | null> }> = [
    { sql: 'DELETE FROM assignments WHERE mode = ?', args: ['sandbox'] },
    { sql: 'DELETE FROM participant_sessions WHERE mode = ?', args: ['sandbox'] },
    { sql: 'DELETE FROM participants WHERE mode = ?', args: ['sandbox'] },
    {
      sql: `INSERT INTO event_config (
              mode, status, event_round, site_title, welcome_headline, welcome_subtext,
              event_name, event_date, start_time, end_time, timezone,
              venue_name, venue_address, maps_url, maps_embed_query, gift_budget_vnd,
              dress_code, description, notes, music_enabled_default, custom_audio_url,
              animations_enabled_default, opened_at, closed_at, updated_at
            ) VALUES (?, 'open', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)
            ON CONFLICT(mode) DO UPDATE SET
              status = 'open',
              event_round = excluded.event_round,
              site_title = excluded.site_title,
              welcome_headline = excluded.welcome_headline,
              welcome_subtext = excluded.welcome_subtext,
              event_name = excluded.event_name,
              event_date = excluded.event_date,
              start_time = excluded.start_time,
              end_time = excluded.end_time,
              timezone = excluded.timezone,
              venue_name = excluded.venue_name,
              venue_address = excluded.venue_address,
              maps_url = excluded.maps_url,
              maps_embed_query = excluded.maps_embed_query,
              gift_budget_vnd = excluded.gift_budget_vnd,
              dress_code = excluded.dress_code,
              description = excluded.description,
              notes = excluded.notes,
              music_enabled_default = excluded.music_enabled_default,
              custom_audio_url = excluded.custom_audio_url,
              animations_enabled_default = excluded.animations_enabled_default,
              opened_at = excluded.opened_at,
              closed_at = NULL,
              updated_at = excluded.updated_at`,
      args: [
        'sandbox',
        nextRound,
        liveCfg.site_title as string,
        liveCfg.welcome_headline as string,
        liveCfg.welcome_subtext as string,
        liveCfg.event_name as string,
        liveCfg.event_date as string,
        liveCfg.start_time as string,
        liveCfg.end_time as string,
        liveCfg.timezone as string,
        liveCfg.venue_name as string,
        liveCfg.venue_address as string,
        liveCfg.maps_url as string,
        liveCfg.maps_embed_query as string,
        Number(liveCfg.gift_budget_vnd),
        liveCfg.dress_code as string,
        liveCfg.description as string,
        liveCfg.notes as string,
        Number(liveCfg.music_enabled_default),
        (liveCfg.custom_audio_url as string | null) ?? null,
        Number(liveCfg.animations_enabled_default),
        now,
        now,
      ],
    },
  ];

  const sandboxIds: string[] = [];
  for (const p of livePartsRes.rows) {
    const id = crypto.randomUUID();
    sandboxIds.push(id);
    writeStmts.push({
      sql: `INSERT INTO participants (id, mode, full_name, normalized_name, sort_order, character_config_json, has_drawn, ticket_confirmed, created_at, updated_at)
            VALUES (?, 'sandbox', ?, ?, ?, ?, 0, 0, ?, ?)`,
      args: [
        id,
        String(p.full_name),
        String(p.normalized_name),
        Number(p.sort_order),
        String(p.character_config_json),
        now,
        now,
      ],
    });
  }

  if (sandboxIds.length >= 2) {
    const derangement = generateDerangement(sandboxIds);
    const appKey = getAppEncryptionKey();
    for (const [giverId, recipientId] of derangement.entries()) {
      const enc = encryptCompact(appKey, recipientId);
      const tag = makeUnclaimedTag('sandbox', nextRound, recipientId);
      writeStmts.push({
        sql: `INSERT INTO assignments (id, mode, giver_id, unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc)
              VALUES (?, 'sandbox', ?, ?, ?, ?)`,
        args: [crypto.randomUUID(), giverId, enc, tag, enc],
      });
    }
  }

  await withDbWriteLock(ctx, () =>
    runWithBusyRetry(() => ctx.client.batch(writeStmts, 'write'))
  );

  return { eventRound: nextRound };
}

/**
 * Reveals a single Secret Santa assignment for an authenticated organizer
 * after explicit confirmation. Never returns recovery codes or bulk data.
 */
export async function revealSingleAssignmentForAdmin(
  mode: AppMode,
  giverId: string,
  ctx: DbContext = getDbContext()
): Promise<AdminRevealedAssignment> {
  const cfgRes = await ctx.client.execute({
    sql: 'SELECT status FROM event_config WHERE mode = ? LIMIT 1',
    args: [mode],
  });
  const cfg = cfgRes.rows[0];
  if (!cfg || String(cfg.status) === 'draft') {
    throw new VaultError(
      'EVENT_NOT_OPEN',
      409,
      'Event is in Draft mode so pairings have not been generated yet.'
    );
  }

  const giverRes = await ctx.client.execute({
    sql: `SELECT id, full_name, character_config_json, has_drawn
          FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
    args: [giverId, mode],
  });
  const giverRow = giverRes.rows[0];
  if (!giverRow) {
    throw new VaultError('NOT_FOUND', 404, 'Participant not found on the roster.');
  }

  const assignRes = await ctx.client.execute({
    sql: `SELECT admin_recipient_enc, unclaimed_recipient_enc, claimed_at
          FROM assignments WHERE mode = ? AND giver_id = ? LIMIT 1`,
    args: [mode, giverId],
  });
  const assignRow = assignRes.rows[0];
  const enc = assignRow?.admin_recipient_enc ?? assignRow?.unclaimed_recipient_enc;
  if (!assignRow || !enc) {
    throw new VaultError(
      'INVALID_STATE',
      409,
      'This legacy draw does not have an admin-encrypted backup copy (resync Sandbox or open a new round).'
    );
  }

  const recipientId = decryptCompact(getAppEncryptionKey(), String(enc));
  const recRes = await ctx.client.execute({
    sql: `SELECT id, full_name, character_config_json, has_drawn
          FROM participants WHERE id = ? AND mode = ? LIMIT 1`,
    args: [recipientId, mode],
  });
  const recRow = recRes.rows[0];
  if (!recRow) {
    throw new VaultError('NOT_FOUND', 404, 'Recipient information not found.');
  }

  return {
    mode,
    giver: rowToParticipant(giverRow),
    recipient: rowToParticipant(recRow),
    claimedAt: assignRow.claimed_at ? Number(assignRow.claimed_at) : null,
  };
}
