import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { eventConfig, participants, participantSessions } from '@/db/schema';
import { CharacterConfigSchema } from '@/components/characters/schema';
import { logAudit } from '@/server/audit';
import {
  checkSameOrigin,
  readParticipantSessionCookie,
  resolveAuthorizedMode,
} from '@/server/auth';
import { sha256Hex } from '@/server/crypto';
import { consumeRateLimit } from '@/server/rate-limit';
import { parseJsonBody } from '@/server/request-guard';

const BodySchema = z.object({
  characterConfig: CharacterConfigSchema,
});

export async function PATCH(req: NextRequest) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Sandbox preview access denied.' }, { status: 403 });
  }

  const sessionPayload = readParticipantSessionCookie(req, mode);
  if (!sessionPayload || sessionPayload.mode !== mode) {
    return NextResponse.json(
      { error: 'Please complete your draw or unlock your secret before customizing your avatar.' },
      { status: 401 }
    );
  }

  const avatarLimit = await consumeRateLimit(
    `my_avatar:${mode}:${sessionPayload.participantId}`,
    30,
    15 * 60 * 1000
  );
  if (!avatarLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many avatar updates. Please wait a moment.' },
      { status: 429 }
    );
  }

  const body = await parseJsonBody(req, BodySchema, {
    maxBytes: 8192,
    errorMessage: 'Invalid avatar configuration.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const { db } = getDbContext();
  const cfgRows = await db
    .select({ eventRound: eventConfig.eventRound, status: eventConfig.status })
    .from(eventConfig)
    .where(eq(eventConfig.mode, mode))
    .limit(1);

  const cfg = cfgRows[0];
  if (!cfg || cfg.eventRound !== sessionPayload.eventRound) {
    return NextResponse.json({ error: 'Your session is no longer valid.' }, { status: 401 });
  }
  if (cfg.status === 'archived') {
    return NextResponse.json(
      { error: 'This event is archived and avatars can no longer be edited.' },
      { status: 409 }
    );
  }

  const sessRows = await db
    .select({ id: participantSessions.id, expiresAt: participantSessions.expiresAt })
    .from(participantSessions)
    .where(
      and(
        eq(participantSessions.id, sessionPayload.sid),
        eq(participantSessions.mode, mode),
        eq(participantSessions.eventRound, sessionPayload.eventRound),
        eq(participantSessions.participantId, sessionPayload.participantId),
        eq(participantSessions.tokenHash, sha256Hex(sessionPayload.token))
      )
    )
    .limit(1);

  const sessRow = sessRows[0];
  if (!sessRow || sessRow.expiresAt <= Date.now()) {
    return NextResponse.json({ error: 'Your session has expired.' }, { status: 401 });
  }

  const serialized = JSON.stringify(parsed.characterConfig);
  await db
    .update(participants)
    .set({
      characterConfigJson: serialized,
      updatedAt: Date.now(),
    })
    .where(
      and(
        eq(participants.id, sessionPayload.participantId),
        eq(participants.mode, mode)
      )
    );

  await logAudit(mode, 'system', 'participant_avatar_updated', {
    participantId: sessionPayload.participantId,
  });

  return NextResponse.json({
    ok: true,
    participantId: sessionPayload.participantId,
    characterConfigJson: serialized,
  });
}
