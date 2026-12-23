import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  checkSameOrigin,
  getClientIpHash,
  readParticipantSessionCookie,
  readPendingTicketCookie,
  resolveAuthorizedMode,
  setParticipantSessionCookie,
  setPendingTicketCookie,
} from '@/server/auth';
import { consumeRateLimit } from '@/server/rate-limit';
import { parseJsonBody } from '@/server/request-guard';
import { claimDraw, VaultError } from '@/server/vault/assignments-vault';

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

  const claimLimit = await consumeRateLimit(
    `draw_claim:${mode}:${getClientIpHash(req)}`,
    30,
    15 * 60 * 1000
  );
  if (!claimLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again in a few minutes.' },
      { status: 429 }
    );
  }

  const body = await parseJsonBody(req, BodySchema, {
    maxBytes: 4096,
    errorMessage: 'Please select your name before opening your gift.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  try {
    const existingSession = readParticipantSessionCookie(req, mode);
    const existingPendingTicket = readPendingTicketCookie(req, mode);

    const result = await claimDraw({
      mode,
      participantId: parsed.participantId,
      existingSession,
      existingPendingTicket,
    });

    const res = NextResponse.json({
      idempotent: result.idempotent,
      giver: result.giver,
      recipient: result.recipient,
      ticketPending: result.ticketPending,
      recoveryCode: result.recoveryCode,
    });

    setParticipantSessionCookie(res, mode, result.sessionCookiePayload);
    if (result.pendingTicketCookiePayload) {
      setPendingTicketCookie(res, mode, result.pendingTicketCookiePayload);
    }

    return res;
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Something went wrong while opening your gift. Please try again.' },
      { status: 500 }
    );
  }
}
