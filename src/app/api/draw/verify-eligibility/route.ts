import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { participants } from '@/db/schema';
import {
  checkSameOrigin,
  getClientIpHash,
  readParticipantSessionCookie,
  resolveAuthorizedMode,
} from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';
import { consumeRateLimit } from '@/server/rate-limit';
import { parseJsonBody } from '@/server/request-guard';

const BodySchema = z.object({
  participantId: z.string().min(1).max(64),
});

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Sandbox preview access denied.' }, { status: 403 });
  }

  const eligLimit = await consumeRateLimit(
    `verify_elig:${mode}:${getClientIpHash(req)}`,
    60,
    15 * 60 * 1000
  );
  if (!eligLimit.allowed) {
    return NextResponse.json(
      { eligible: false, reason: 'RATE_LIMITED', message: 'Too many requests. Please wait a moment.' },
      { status: 429 }
    );
  }

  const body = await parseJsonBody(req, BodySchema, {
    maxBytes: 4096,
    errorMessage: 'Invalid participant information.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const event = await getPublicEventConfig(mode);
  if (!event || event.status !== 'open') {
    return NextResponse.json(
      {
        eligible: false,
        reason: 'EVENT_NOT_OPEN',
        message: 'The Secret Santa draw is not currently open.',
      },
      { status: 409 }
    );
  }

  const { db } = getDbContext();
  const rows = await db
    .select({
      id: participants.id,
      fullName: participants.fullName,
      hasDrawn: participants.hasDrawn,
    })
    .from(participants)
    .where(and(eq(participants.id, parsed.participantId), eq(participants.mode, mode)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return NextResponse.json(
      { eligible: false, reason: 'NOT_FOUND', message: 'Participant not found.' },
      { status: 404 }
    );
  }

  if (row.hasDrawn) {
    const sess = readParticipantSessionCookie(req, mode);
    const sameSession =
      sess !== null &&
      sess.mode === mode &&
      sess.eventRound === event.eventRound &&
      sess.participantId === row.id;

    return NextResponse.json({
      eligible: false,
      alreadyDrawn: true,
      sameSession,
      message: sameSession
        ? 'You have already opened your gift in this browser.'
        : 'This participant has already drawn. If this is you, choose "View My Secret" and enter your recovery code.',
    });
  }

  return NextResponse.json({
    eligible: true,
    alreadyDrawn: false,
  });
}
