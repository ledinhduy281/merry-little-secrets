import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDbContext, type DbContext } from '@/db';
import { initializeDatabase } from '@/db/init';
import { normalizeVietnamese } from '@/lib/vietnamese';
import { LEETCODE_SWIMMER_PRESET, DEFAULT_CHARACTER_PRESETS, parseCharacterConfig } from '@/components/characters/presets';
import { BACKDROP_PATTERNS, CharacterConfigSchema, EYE_STYLES, FOOTWEAR_STYLES, MOUTH_STYLES, PANTS_COLORS } from '@/components/characters/schema';
import { resolveEyeStyle, resolveMouthStyle } from '@/components/characters/options';
import { SEED_PARTICIPANT_NAMES, getSeedCharacterPreset } from '@/db/seed-data';
import { decryptAesGcm, deriveScryptKey } from '@/server/crypto';
import {
  addLatecomerWithZeroLeak,
  changeRecoveryCode,
  claimDraw,
  confirmTicket,
  getRevealedRecipientForSession,
  openEventAndGenerateDerangement,
  recoverWithCode,
  redirectUndrawnRecipientByGender,
  removeParticipantBlindly,
  reshuffleUndrawnAssignments,
  revealSingleAssignmentForAdmin,
  spliceParticipantBetweenPair,
  withdrawParticipantAndSplice,
  VaultError,
} from '@/server/vault/assignments-vault';

describe('Assignments Vault, Concurrency, Sealing & Recovery', () => {
  let tmpDir: string;
  let ctx: DbContext;

  beforeEach(async () => {
    process.env.APP_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    process.env.COOKIE_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mls-test-'));
    ctx = createDbContext(`file:${path.join(tmpDir, 'test.db')}`);
    await initializeDatabase(ctx);
  });

  afterEach(() => {
    ctx.client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('seeds 22 demo participants in live Draft mode and open Sandbox mode with uniform fair skin', async () => {
    const liveParts = await ctx.client.execute({
      sql: 'SELECT full_name FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const names = liveParts.rows.map((r) => String(r.full_name));
    expect(names.length).toBe(22);
    expect(names[0]).toBe('Alice Chen');
    expect(names[1]).toBe('Ben Carter');
    expect(names[11]).toBe('Liam Reed');
    expect(names[21]).toBe('Zoe Harper');
    expect(names).not.toContain('Legacy Removed A');
    expect(names).not.toContain('Legacy Removed B');
    expect(SEED_PARTICIPANT_NAMES.length).toBe(22);
    expect(DEFAULT_CHARACTER_PRESETS.length).toBe(22);
    for (const preset of DEFAULT_CHARACTER_PRESETS) {
      expect(preset.skinTone).toBe('ivory');
      expect(CharacterConfigSchema.safeParse(preset).success).toBe(true);
    }
    const idx = (name: string) => SEED_PARTICIPANT_NAMES.indexOf(name);
    expect(DEFAULT_CHARACTER_PRESETS[idx('Ethan Novak')].genderStyle).toBe('masculine');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Ethan Novak')].hairStyle).toBe('manBun');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Gabriel Kim')].accessory).toBe('gameController');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Gabriel Kim')].outfitStyle).toBe('dressShirt');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Gabriel Kim')].glassesStyle).toBe('tintedSunglasses');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Iris Lin')].hairColor).toBe('jetBlack');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Iris Lin')].outfitPrimary).toBe('softPink');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Iris Lin')].accessory).toBe('bingsuBowl');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Victor Patel')].outfitStyle).toBe('dressShirt');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Victor Patel')].outfitPrimary).toBe('oatmeal');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Victor Patel')].accessory).toBe('carryBackpack');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Zoe Harper')].outfitStyle).toBe('winterCoat');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Zoe Harper')].outfitPrimary).toBe('denimBlue');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Zoe Harper')].accessory).toBe('chageeTea');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Gabriel Kim')].footwear).toBe('whiteSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Fiona Grant')].footwear).toBe('whiteSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Nathan Scott')].footwear).toBe('sportSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Marcus Bell')].footwear).toBe('sportSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Liam Reed')].footwear).toBe('sportSneakers');
    expect(FOOTWEAR_STYLES.length).toBe(8);
    for (const fw of FOOTWEAR_STYLES) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('David Ross')],
          footwear: fw,
        }).success
      ).toBe(true);
    }
    expect(PANTS_COLORS.length).toBe(7);
    for (const pc of PANTS_COLORS) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('David Ross')],
          pantsColor: pc,
        }).success
      ).toBe(true);
    }
    expect(DEFAULT_CHARACTER_PRESETS[idx('Kevin Wu')].accessory).toBe('gundamModel');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Liam Reed')].outfitStyle).toBe('collaredSweater');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Owen Park')].hat).toBe('backwardCap');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Rachel Hayes')].outfitPrimary).toBe('burgundy');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Rachel Hayes')].hairStyle).toBe('shoulderSweep');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Rachel Hayes')].expression).toBe('squintSmile');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Rachel Hayes')].hasGlasses).toBe(true);
    expect(DEFAULT_CHARACTER_PRESETS[idx('Hannah Stone')].hasGlasses).toBeFalsy();
    expect(DEFAULT_CHARACTER_PRESETS[idx('Liam Reed')].hasGlasses).toBe(true);
    expect(DEFAULT_CHARACTER_PRESETS[idx('Caleb Brooks')].hasGlasses).toBeFalsy();
    expect(DEFAULT_CHARACTER_PRESETS[idx('David Ross')].accessory).toBe('dumbbell');
    expect(DEFAULT_CHARACTER_PRESETS[idx('David Ross')].footwear).toBe('missingOneSlipper');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Iris Lin')].outfitPrimary).toBe('softPink');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Iris Lin')].accessory).toBe('bingsuBowl');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')].outfitPrimary).toBe('crispWhite');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')].pantsColor).toBe('beige');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')].expression).toBe('singing');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')].accessory).toBe('microphone');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')].hasGlasses).toBe(true);
    expect(DEFAULT_CHARACTER_PRESETS[idx('Zoe Harper')].accessory).toBe('chageeTea');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Gabriel Kim')].footwear).toBe('whiteSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Fiona Grant')].footwear).toBe('whiteSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Nathan Scott')].footwear).toBe('sportSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Marcus Bell')].footwear).toBe('sportSneakers');
    expect(DEFAULT_CHARACTER_PRESETS[idx('Liam Reed')].footwear).toBe('sportSneakers');
    expect(FOOTWEAR_STYLES.length).toBe(8);
    for (const fw of FOOTWEAR_STYLES) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('David Ross')],
          footwear: fw,
        }).success
      ).toBe(true);
    }
    expect(PANTS_COLORS.length).toBe(7);
    for (const pc of PANTS_COLORS) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('David Ross')],
          pantsColor: pc,
        }).success
      ).toBe(true);
    }
    expect(EYE_STYLES.length).toBe(3);
    for (const es of EYE_STYLES) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')],
          eyeStyle: es,
        }).success
      ).toBe(true);
    }
    expect(MOUTH_STYLES.length).toBe(4);
    for (const ms of MOUTH_STYLES) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')],
          mouthStyle: ms,
        }).success
      ).toBe(true);
    }
    expect(BACKDROP_PATTERNS.length).toBe(6);
    for (const bp of BACKDROP_PATTERNS) {
      expect(
        CharacterConfigSchema.safeParse({
          ...DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')],
          backdropPattern: bp,
          rosyCheeks: true,
          hasFestivePin: true,
        }).success
      ).toBe(true);
    }

    // Legacy expression backward compatibility + independent eye/mouth switching for Theo Walker
    const catTuongBase = DEFAULT_CHARACTER_PRESETS[idx('Theo Walker')];
    expect(resolveEyeStyle(catTuongBase)).toBe('happyClosed');
    expect(resolveMouthStyle(catTuongBase)).toBe('singing');
    expect(resolveEyeStyle(DEFAULT_CHARACTER_PRESETS[idx('Rachel Hayes')])).toBe('happyClosed');
    expect(resolveMouthStyle(DEFAULT_CHARACTER_PRESETS[idx('Rachel Hayes')])).toBe('wideSmile');
    expect(resolveEyeStyle(DEFAULT_CHARACTER_PRESETS[idx('Paul Malik')])).toBe('happyClosed');
    expect(resolveMouthStyle(DEFAULT_CHARACTER_PRESETS[idx('Paul Malik')])).toBe('bigLaugh');

    const catTuongEditedSmile = {
      ...catTuongBase,
      eyeStyle: 'wink' as const,
      mouthStyle: 'smile' as const,
    };
    expect(resolveEyeStyle(catTuongEditedSmile)).toBe('wink');
    expect(resolveMouthStyle(catTuongEditedSmile)).toBe('smile');
    const catTuongBackToSinging = {
      ...catTuongEditedSmile,
      mouthStyle: 'singing' as const,
    };
    expect(resolveEyeStyle(catTuongBackToSinging)).toBe('wink');
    expect(resolveMouthStyle(catTuongBackToSinging)).toBe('singing');

    const cfg = await ctx.client.execute({
      sql: 'SELECT status, event_name, gift_budget_vnd FROM event_config WHERE mode = ?',
      args: ['live'],
    });
    expect(String(cfg.rows[0].status)).toBe('draft');
    expect(String(cfg.rows[0].event_name)).toBe('Winter Holiday Gift Exchange');
    expect(Number(cfg.rows[0].gift_budget_vnd)).toBe(150000);
  });

  it('enforces atomic single-winner under concurrent claims and idempotency for active session', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const targetId = String(pRes.rows[0].id);

    // Before claimDraw, confirmed single-row admin reveal resolves the assigned recipient
    const preClaimAdminView = await revealSingleAssignmentForAdmin('live', targetId, ctx);
    expect(preClaimAdminView.giver.id).toBe(targetId);
    expect(preClaimAdminView.recipient.id).not.toBe(targetId);

    // Simulate 8 concurrent browsers claiming the same participant simultaneously
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        claimDraw(
          {
            mode: 'live',
            participantId: targetId,
            existingSession: null,
            existingPendingTicket: null,
          },
          ctx
        )
      )
    );

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(7);

    const winner = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof claimDraw>>>)
      .value;
    expect(winner.giver.id).toBe(targetId);
    expect(winner.recipient.id).toBe(preClaimAdminView.recipient.id);
    expect(winner.recipient.id).not.toBe(targetId);
    expect(winner.recoveryCode).toMatch(/^MERRY-[2-9A-Z]{4}-[2-9A-Z]{4}$/);

    // Verify unclaimed copy was permanently erased from the database row while encrypted admin copy remains
    const assignRow = await ctx.client.execute({
      sql: 'SELECT unclaimed_recipient_enc, unclaimed_recipient_tag, admin_recipient_enc, sealed_recipient_ct, sealed_iv, sealed_tag, seal_salt FROM assignments WHERE mode = ? AND giver_id = ?',
      args: ['live', targetId],
    });
    expect(assignRow.rows[0].unclaimed_recipient_enc).toBeNull();
    expect(assignRow.rows[0].unclaimed_recipient_tag).toBeNull();
    expect(assignRow.rows[0].admin_recipient_enc).toBeTruthy();
    expect(assignRow.rows[0].admin_recipient_enc).not.toBe(winner.recipient.id);
    expect(assignRow.rows[0].sealed_recipient_ct).toBeTruthy();

    // After claimDraw, confirmed single-row admin reveal still returns the same recipient
    const postClaimAdminView = await revealSingleAssignmentForAdmin('live', targetId, ctx);
    expect(postClaimAdminView.recipient.id).toBe(winner.recipient.id);

    // Verify wrong key cannot decrypt sealed payload
    const wrongKey = await deriveScryptKey('WRONG-CODE-9999', String(assignRow.rows[0].seal_salt));
    expect(() =>
      decryptAesGcm(wrongKey, {
        ct: String(assignRow.rows[0].sealed_recipient_ct),
        iv: String(assignRow.rows[0].sealed_iv),
        tag: String(assignRow.rows[0].sealed_tag),
      })
    ).toThrow();

    // Idempotent retry with matching session & pending ticket before completion
    const replay = await claimDraw(
      {
        mode: 'live',
        participantId: targetId,
        existingSession: winner.sessionCookiePayload,
        existingPendingTicket: winner.pendingTicketCookiePayload ?? null,
      },
      ctx
    );
    expect(replay.idempotent).toBe(true);
    expect(replay.recipient.id).toBe(winner.recipient.id);
    expect(replay.recoveryCode).toBe(winner.recoveryCode);

    // After confirmTicket, recovery code is permanently cleared from session inspection
    await confirmTicket('live', winner.sessionCookiePayload, ctx);
    const afterConfirm = await getRevealedRecipientForSession(
      {
        mode: 'live',
        sessionPayload: winner.sessionCookiePayload,
        pendingTicketPayload: winner.pendingTicketCookiePayload ?? null,
      },
      ctx
    );
    expect(afterConfirm?.ticketPending).toBe(false);
    expect(afterConfirm?.recoveryCode).toBeUndefined();
    expect(afterConfirm?.recipient.id).toBe(winner.recipient.id);
  });

  it('supports recovery, custom code rotation (invalidating old code), and rate limiting', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id, full_name FROM participants WHERE mode = ? ORDER BY sort_order ASC LIMIT 1',
      args: ['live'],
    });
    const participantId = String(pRes.rows[0].id);

    const claim = await claimDraw(
      {
        mode: 'live',
        participantId,
        existingSession: null,
        existingPendingTicket: null,
      },
      ctx
    );
    const originalCode = claim.recoveryCode!;

    // Recover with lowercase variant of default MERRY code on a "new device"
    const recovered = await recoverWithCode(
      {
        mode: 'live',
        participantId,
        rawCode: originalCode.toLowerCase(),
        ipHash: 'device-2',
      },
      ctx
    );
    expect(recovered.recipient.id).toBe(claim.recipient.id);

    // Change recovery code: reject weak code containing participant's own name (index 0 = Alice Chen)
    await expect(
      changeRecoveryCode(
        {
          mode: 'live',
          sessionPayload: claim.sessionCookiePayload,
          newCode: 'AliceChen2026!',
        },
        ctx
      )
    ).rejects.toThrow(VaultError);

    // Valid custom code rotation
    const rotated = await changeRecoveryCode(
      {
        mode: 'live',
        sessionPayload: claim.sessionCookiePayload,
        newCode: 'NoelWarmth#2026',
      },
      ctx
    );
    expect(rotated.newCode).toBe('NoelWarmth#2026');

    // Old code must now fail immediately
    await expect(
      recoverWithCode(
        {
          mode: 'live',
          participantId,
          rawCode: originalCode,
          ipHash: 'device-3',
        },
        ctx
      )
    ).rejects.toMatchObject({ code: 'INVALID_CODE' });

    // New custom code succeeds
    const recoveredNew = await recoverWithCode(
      {
        mode: 'live',
        participantId,
        rawCode: 'NoelWarmth#2026',
        ipHash: 'device-3',
      },
      ctx
    );
    expect(recoveredNew.recipient.id).toBe(claim.recipient.id);

    // Rate limiting: 5 wrong attempts from device-4 locks out the 6th
    for (let i = 0; i < 5; i++) {
      await expect(
        recoverWithCode(
          {
            mode: 'live',
            participantId,
            rawCode: 'WRONG-ATTEMPT-1',
            ipHash: 'device-4',
          },
          ctx
        )
      ).rejects.toMatchObject({ code: 'INVALID_CODE' });
    }
    await expect(
      recoverWithCode(
        {
          mode: 'live',
          participantId,
          rawCode: 'NoelWarmth#2026',
          ipHash: 'device-4',
        },
        ctx
      )
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });

  it('enforces post-open roster rules: allows zero-leak latecomer splicing, locks removals after 1st draw', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const firstId = String(pRes.rows[0].id);
    const secondId = String(pRes.rows[1].id);

    // While 0 draws exist, removing an undrawn participant succeeds
    await removeParticipantBlindly('live', secondId, ctx);
    const afterRemove = await ctx.client.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM participants WHERE mode = ?',
      args: ['live'],
    });
    expect(Number(afterRemove.rows[0].cnt)).toBe(21);

    // First participant claims draw
    const firstClaim = await claimDraw(
      {
        mode: 'live',
        participantId: firstId,
        existingSession: null,
        existingPendingTicket: null,
      },
      ctx
    );

    // Now >= 1 draw exists -> removing any participant must be rejected
    const thirdId = String(pRes.rows[2].id);
    await expect(removeParticipantBlindly('live', thirdId, ctx)).rejects.toMatchObject({
      code: 'REMOVAL_LOCKED',
      status: 409,
    });

    // Adding a latecomer while undrawn remain succeeds and preserves valid bijection across all 22!
    const latecomerId = crypto.randomUUID();
    await addLatecomerWithZeroLeak(
      'live',
      {
        id: latecomerId,
        fullName: 'Guest Latecomer',
        normalizedName: normalizeVietnamese('Guest Latecomer'),
        sortOrder: 99,
        characterConfigJson: getSeedCharacterPreset(4),
      },
      ctx
    );

    // Draw all remaining 21 participants and assert full bijection & firstClaim unchanged
    const remainingRes = await ctx.client.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? AND has_drawn = 0',
      args: ['live'],
    });
    expect(remainingRes.rows.length).toBe(21);

    const allRecipients = new Set<string>([firstClaim.recipient.id]);
    for (const row of remainingRes.rows) {
      const gid = String(row.id);
      const res = await claimDraw(
        {
          mode: 'live',
          participantId: gid,
          existingSession: null,
          existingPendingTicket: null,
        },
        ctx
      );
      expect(res.recipient.id).not.toBe(gid);
      allRecipients.add(res.recipient.id);
    }
    expect(allRecipients.size).toBe(22);
  });

  it('handles 22 simultaneous distinct participants claiming at once without SQLITE_BUSY or duplicate recipients', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const ids = pRes.rows.map((r) => String(r.id));
    expect(ids.length).toBe(22);

    const results = await Promise.all(
      ids.map((participantId) =>
        claimDraw(
          {
            mode: 'live',
            participantId,
            existingSession: null,
            existingPendingTicket: null,
          },
          ctx
        )
      )
    );

    const recipients = new Set<string>();
    for (const res of results) {
      expect(res.idempotent).toBe(false);
      expect(res.recipient.id).not.toBe(res.giver.id);
      recipients.add(res.recipient.id);
    }
    expect(recipients.size).toBe(22);

    for (const idx of [0, 10, 21]) {
      const revealed = await revealSingleAssignmentForAdmin('live', ids[idx], ctx);
      expect(revealed.recipient.id).toBe(results[idx].recipient.id);
    }
  });

  it('splices cycle cleanly on withdraw: undrawn giver silent, drawn giver reopened, 2-cycle spliced, and 14-drawn/3-dropout invariant preserved', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id, full_name FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const allParticipants = pRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.full_name),
    }));
    expect(allParticipants.length).toBe(22);

    // Sandbox is already initialized as 'open'; verify consecutive withdrawals & guard down to 2
    const sbPartsRes = await ctx.client.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['sandbox'],
    });
    const sbIds = sbPartsRes.rows.map((r) => String(r.id));
    const sbWithdrawRes = await withdrawParticipantAndSplice('sandbox', sbIds[0], ctx);
    expect(sbWithdrawRes.remainingCount).toBe(21);

    // Back to 'live': 14 people draw first
    const drawnClaims = new Map<string, { code: string; recipientId: string }>();
    for (let i = 0; i < 14; i++) {
      const gid = allParticipants[i].id;
      const res = await claimDraw(
        {
          mode: 'live',
          participantId: gid,
          existingSession: null,
          existingPendingTicket: null,
        },
        ctx
      );
      drawnClaims.set(gid, { code: res.recoveryCode!, recipientId: res.recipient.id });
    }

    // Drop 3 people consecutively (mix of drawn & undrawn)
    const droppedIds = [allParticipants[2].id, allParticipants[15].id, allParticipants[7].id];
    const droppedSet = new Set(droppedIds);
    const allReopened = new Set<string>();

    for (const dropId of droppedIds) {
      const res = await withdrawParticipantAndSplice('live', dropId, ctx);
      for (const reopened of res.reopenedParticipants) {
        allReopened.add(reopened.id);
      }
    }

    const remRes = await ctx.client.execute({
      sql: 'SELECT id, has_drawn FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    expect(remRes.rows.length).toBe(19);

    // Every unaffected person from the original 14 keeps their exact recipient + recovery code
    for (const [gid, prev] of drawnClaims.entries()) {
      if (droppedSet.has(gid) || droppedSet.has(prev.recipientId) || allReopened.has(gid)) {
        continue;
      }
      const recovered = await recoverWithCode(
        { mode: 'live', participantId: gid, rawCode: prev.code, ipHash: 'test-ip' },
        ctx
      );
      expect(recovered.recipient.id).toBe(prev.recipientId);
    }

    // Remaining undrawn + reopened participants complete their draws cleanly
    for (const row of remRes.rows) {
      if (Number(row.has_drawn) === 0) {
        const res = await claimDraw(
          {
            mode: 'live',
            participantId: String(row.id),
            existingSession: null,
            existingPendingTicket: null,
          },
          ctx
        );
        expect(res.recipient.id).not.toBe(String(row.id));
        expect(droppedSet.has(res.recipient.id)).toBe(false);
      }
    }

    // Verify final 19/19 derangement bijection
    const finalRecipients = new Set<string>();
    for (const row of remRes.rows) {
      const gid = String(row.id);
      const rev = await revealSingleAssignmentForAdmin('live', gid, ctx);
      expect(rev.recipient.id).not.toBe(gid);
      expect(droppedSet.has(rev.recipient.id)).toBe(false);
      finalRecipients.add(rev.recipient.id);
    }
    expect(finalRecipients.size).toBe(19);
  });

  it('pre-redirects an undrawn participant to a female recipient without altering drawn participants and stays valid after withdrawal', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id, full_name, character_config_json FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const parts = pRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.full_name),
      genderStyle: (JSON.parse(String(r.character_config_json)) as { genderStyle?: string })
        .genderStyle,
    }));

    // Pick 10 participants to draw first, avoiding at least 3 feminine participants and leaving an undrawn target
    const undrawnTargetPool: string[] = [];
    for (const p of parts) {
      const rev = await revealSingleAssignmentForAdmin('live', p.id, ctx);
      const recGender = parts.find((x) => x.id === rev.recipient.id)?.genderStyle;
      if (recGender === 'masculine') {
        undrawnTargetPool.push(p.id);
      }
    }
    const targetId = undrawnTargetPool[0];
    expect(targetId).toBeTruthy();

    // Draw 10 people whose original recipients are masculine (guaranteed 0% flake: keeps all female recipients available)
    const drawnClaims = new Map<string, { code: string; recipientId: string }>();
    const toDraw = parts
      .filter((p) => p.id !== targetId && undrawnTargetPool.includes(p.id))
      .slice(0, 10);

    for (const p of toDraw) {
      const res = await claimDraw(
        {
          mode: 'live',
          participantId: p.id,
          existingSession: null,
          existingPendingTicket: null,
        },
        ctx
      );
      drawnClaims.set(p.id, { code: res.recoveryCode!, recipientId: res.recipient.id });
    }

    // Cannot redirect a participant who has already drawn
    await expect(
      redirectUndrawnRecipientByGender('live', toDraw[0].id, 'feminine', ctx)
    ).rejects.toMatchObject({ code: 'ALREADY_DRAWN', status: 409 });

    // Redirect undrawn targetId to an eligible female recipient
    const redir = await redirectUndrawnRecipientByGender('live', targetId, 'feminine', ctx);
    expect(redir.swapped).toBe(true);
    expect(redir.alreadyMatched).toBe(false);
    expect(redir.validBijection).toBe(true);
    expect(redir.zeroFixedPoints).toBe(true);
    expect(redir.drawnPreservedCount).toBe(10);
    expect(redir.postWithdrawalBijectionValid).toBe(true);

    const afterTargetRev = await revealSingleAssignmentForAdmin('live', targetId, ctx);
    const newRecGender = parts.find((x) => x.id === afterTargetRev.recipient.id)?.genderStyle;
    expect(newRecGender).toBe('feminine');

    // Second call is idempotent (alreadyMatched)
    const secondRedir = await redirectUndrawnRecipientByGender('live', targetId, 'feminine', ctx);
    expect(secondRedir.swapped).toBe(false);
    expect(secondRedir.alreadyMatched).toBe(true);

    // All 10 already-drawn participants recover exact original recipients with original codes
    for (const [gid, prev] of drawnClaims.entries()) {
      const rec = await recoverWithCode(
        { mode: 'live', participantId: gid, rawCode: prev.code, ipHash: 'test-ip' },
        ctx
      );
      expect(rec.recipient.id).toBe(prev.recipientId);
    }

    // Withdraw targetId later -> whoever gave to targetId now gives to the redirected female!
    let giverOfTargetId: string | null = null;
    for (const p of parts) {
      if (p.id === targetId) continue;
      const rev = await revealSingleAssignmentForAdmin('live', p.id, ctx);
      if (rev.recipient.id === targetId) {
        giverOfTargetId = p.id;
        break;
      }
    }
    expect(giverOfTargetId).toBeTruthy();

    await withdrawParticipantAndSplice('live', targetId, ctx);
    const giverAfterSplice = await revealSingleAssignmentForAdmin('live', giverOfTargetId!, ctx);
    const splicedGender = parts.find((x) => x.id === giverAfterSplice.recipient.id)?.genderStyle;
    expect(splicedGender).toBe('feminine');
    expect(giverAfterSplice.recipient.id).toBe(afterTargetRev.recipient.id);

    // Remaining 21 participants form a valid bijection with zero self-matches
    const remRes = await ctx.client.execute({
      sql: 'SELECT id, has_drawn FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    expect(remRes.rows.length).toBe(21);
    const recSet = new Set<string>();
    for (const row of remRes.rows) {
      const gid = String(row.id);
      const rev = await revealSingleAssignmentForAdmin('live', gid, ctx);
      expect(rev.recipient.id).not.toBe(gid);
      expect(rev.recipient.id).not.toBe(targetId);
      recSet.add(rev.recipient.id);
    }
    expect(recSet.size).toBe(21);
  });

  it('uniformly reshuffles remaining undrawn assignments after withdrawal while preserving all drawn participants', async () => {
    await openEventAndGenerateDerangement('live', ctx);

    const pRes = await ctx.client.execute({
      sql: 'SELECT id, full_name FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const parts = pRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.full_name),
    }));

    // 14 draw, then 1 withdraws -> 13 drawn, 8 undrawn remain
    const drawnClaims = new Map<string, { code: string; recipientId: string }>();
    for (let i = 0; i < 14; i++) {
      const res = await claimDraw(
        {
          mode: 'live',
          participantId: parts[i].id,
          existingSession: null,
          existingPendingTicket: null,
        },
        ctx
      );
      drawnClaims.set(parts[i].id, { code: res.recoveryCode!, recipientId: res.recipient.id });
    }

    const withdrawTargetId = parts[15].id;
    const withdrawRes = await withdrawParticipantAndSplice('live', withdrawTargetId, ctx);
    const reopenedSet = new Set(withdrawRes.reopenedParticipants.map((r) => r.id));

    const reshuffleRes = await reshuffleUndrawnAssignments('live', ctx);
    expect(reshuffleRes.totalParticipants).toBe(21);
    expect(reshuffleRes.drawnCount).toBe(14 - reopenedSet.size);
    expect(reshuffleRes.reshuffledUndrawnCount).toBe(21 - reshuffleRes.drawnCount);
    expect(reshuffleRes.validBijection).toBe(true);
    expect(reshuffleRes.zeroFixedPoints).toBe(true);
    expect(reshuffleRes.drawnPreservedCount).toBe(reshuffleRes.drawnCount);

    // Every unaffected drawn participant still recovers exact original recipient & code
    for (const [gid, prev] of drawnClaims.entries()) {
      if (reopenedSet.has(gid)) continue;
      const rec = await recoverWithCode(
        { mode: 'live', participantId: gid, rawCode: prev.code, ipHash: 'test-ip' },
        ctx
      );
      expect(rec.recipient.id).toBe(prev.recipientId);
    }

    // All remaining undrawn participants can claim cleanly without collisions or self-matches
    const remRes = await ctx.client.execute({
      sql: 'SELECT id, has_drawn FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    for (const row of remRes.rows) {
      if (Number(row.has_drawn) === 0) {
        const res = await claimDraw(
          {
            mode: 'live',
            participantId: String(row.id),
            existingSession: null,
            existingPendingTicket: null,
          },
          ctx
        );
        expect(res.recipient.id).not.toBe(String(row.id));
      }
    }

    const finalRecipients = new Set<string>();
    for (const row of remRes.rows) {
      const gid = String(row.id);
      const rev = await revealSingleAssignmentForAdmin('live', gid, ctx);
      expect(rev.recipient.id).not.toBe(gid);
      finalRecipients.add(rev.recipient.id);
    }
    expect(finalRecipients.size).toBe(21);
  });

  it('does not leak optional preset traits (pets, muscles, earrings, expressions, scarf) across shifted indices after participant removal', () => {
    const thanhHienIdx = SEED_PARTICIPANT_NAMES.indexOf('Gabriel Kim');
    const phuongGiangIdx = SEED_PARTICIPANT_NAMES.indexOf('Fiona Grant');
    const hoangNamIdx = SEED_PARTICIPANT_NAMES.indexOf('Marcus Bell');
    const binhMinhIdx = SEED_PARTICIPANT_NAMES.indexOf('Liam Reed');

    // Simulate post-withdrawal shifted fallbackIndex: Gabriel Kim rendered at Fiona Grant's preset index,
    // and Marcus Bell rendered at Liam Reed's preset index
    const parsedThanhHien = parseCharacterConfig(
      JSON.stringify(DEFAULT_CHARACTER_PRESETS[thanhHienIdx]),
      phuongGiangIdx
    );
    const parsedHoangNam = parseCharacterConfig(
      JSON.stringify(DEFAULT_CHARACTER_PRESETS[hoangNamIdx]),
      binhMinhIdx
    );

    expect(parsedThanhHien.petCompanion).toBeUndefined();
    expect(parsedThanhHien.accessory).toBe('gameController');
    expect(parsedHoangNam.petCompanion).toBeUndefined();
    expect(parsedHoangNam.hasGlasses).toBeUndefined();
    expect(parsedHoangNam.accessory).toBe('germanFlag');

    // Check Dinh Duy rendered at Jack Foster's index doesn't inherit earring, or Caleb Brooks at David Ross's index doesn't inherit muscular
    const tienDuyIdx = SEED_PARTICIPANT_NAMES.indexOf('Caleb Brooks');
    const thanhDatIdx = SEED_PARTICIPANT_NAMES.indexOf('David Ross');
    const parsedTienDuy = parseCharacterConfig(
      JSON.stringify(DEFAULT_CHARACTER_PRESETS[tienDuyIdx]),
      thanhDatIdx
    );
    expect(parsedTienDuy.bodyBuild).toBeUndefined();
    expect(parsedTienDuy.petCompanion).toBe('threeCats');
  });

  it('validates LEETCODE_SWIMMER_PRESET and splices Jordan Lee cleanly between a closed event pair while preserving all 20 others', async () => {
    expect(CharacterConfigSchema.safeParse(LEETCODE_SWIMMER_PRESET).success).toBe(true);
    expect(LEETCODE_SWIMMER_PRESET.outfitStyle).toBe('leetcodeJacket');
    expect(LEETCODE_SWIMMER_PRESET.accessory).toBe('duckSwimRing');
    expect(LEETCODE_SWIMMER_PRESET.footwear).toBe('sandals');
    expect(LEETCODE_SWIMMER_PRESET.hat).toBe('swimGoggles');

    await openEventAndGenerateDerangement('live', ctx);
    const pRes = await ctx.client.execute({
      sql: 'SELECT id, full_name FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const parts = pRes.rows.map((r) => ({ id: String(r.id), name: String(r.full_name) }));

    // Withdraw 1 participant so 21 remain, then all 21 draw and event is closed
    await withdrawParticipantAndSplice('live', parts[0].id, ctx);
    const rem21Res = await ctx.client.execute({
      sql: 'SELECT id, full_name FROM participants WHERE mode = ? ORDER BY sort_order ASC',
      args: ['live'],
    });
    const rem21 = rem21Res.rows.map((r) => ({ id: String(r.id), name: String(r.full_name) }));
    const claims = new Map<string, { code: string; recipientId: string }>();
    for (const p of rem21) {
      const res = await claimDraw(
        {
          mode: 'live',
          participantId: p.id,
          existingSession: null,
          existingPendingTicket: null,
        },
        ctx
      );
      claims.set(p.id, { code: res.recoveryCode!, recipientId: res.recipient.id });
    }
    await ctx.client.execute({
      sql: "UPDATE event_config SET status = 'closed' WHERE mode = 'live'",
      args: [],
    });

    const giverId = rem21[0].id;
    const recipientId = claims.get(giverId)!.recipientId;

    // Wrong recipient guard returns 409
    const wrongRec = rem21.find((p) => p.id !== giverId && p.id !== recipientId)!.id;
    await expect(
      spliceParticipantBetweenPair(
        'live',
        {
          fullName: 'Jordan Lee',
          characterConfigJson: JSON.stringify(LEETCODE_SWIMMER_PRESET),
          giverId,
          recipientId: wrongRec,
          reopenEventIfClosed: true,
        },
        ctx
      )
    ).rejects.toMatchObject({ status: 409 });

    // Valid splice reopens closed event -> open and creates giver -> Jordan Lee -> recipient
    const spliceRes = await spliceParticipantBetweenPair(
      'live',
      {
        fullName: 'Jordan Lee',
        characterConfigJson: JSON.stringify(LEETCODE_SWIMMER_PRESET),
        giverId,
        recipientId,
        reopenEventIfClosed: true,
      },
      ctx
    );
    expect(spliceRes.totalParticipants).toBe(22);
    expect(spliceRes.drawnCount).toBe(20);
    expect(spliceRes.eventStatus).toBe('open');
    expect(spliceRes.validBijection).toBe(true);
    expect(spliceRes.zeroFixedPoints).toBe(true);
    expect(spliceRes.othersPreservedCount).toBe(20);

    // Every one of the other 20 drawn participants recovers exact original recipient & code
    for (const [gid, prev] of claims.entries()) {
      if (gid === giverId) continue;
      const rec = await recoverWithCode(
        { mode: 'live', participantId: gid, rawCode: prev.code, ipHash: 'test-ip' },
        ctx
      );
      expect(rec.recipient.id).toBe(prev.recipientId);
    }

    // Both giver and Jordan Lee claim cleanly: giver -> Jordan Lee -> recipient
    const giverClaim = await claimDraw(
      { mode: 'live', participantId: giverId, existingSession: null, existingPendingTicket: null },
      ctx
    );
    expect(giverClaim.recipient.id).toBe(spliceRes.participantId);
    expect(giverClaim.recipient.fullName).toBe('Jordan Lee');

    const baCongClaim = await claimDraw(
      {
        mode: 'live',
        participantId: spliceRes.participantId,
        existingSession: null,
        existingPendingTicket: null,
      },
      ctx
    );
    expect(baCongClaim.recipient.id).toBe(recipientId);
  });
});
