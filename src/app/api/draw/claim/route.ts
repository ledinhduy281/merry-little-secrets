import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  checkSameOrigin,
  readParticipantSessionCookie,
  readPendingTicketCookie,
  resolveAuthorizedMode,
  setParticipantSessionCookie,
  setPendingTicketCookie,
} from '@/server/auth';
import { claimDraw, VaultError } from '@/server/vault/assignments-vault';

const BodySchema = z.object({
  participantId: z.string().min(1),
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

  let parsed: z.infer<typeof BodySchema>;
  try {
    parsed = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Please select your name before opening your gift.' }, { status: 400 });
  }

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
