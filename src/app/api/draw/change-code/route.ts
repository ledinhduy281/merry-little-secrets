import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  checkSameOrigin,
  readParticipantSessionCookie,
  resolveAuthorizedMode,
  setParticipantSessionCookie,
  setPendingTicketCookie,
} from '@/server/auth';
import { consumeRateLimit } from '@/server/rate-limit';
import { parseJsonBody } from '@/server/request-guard';
import { changeRecoveryCode, VaultError } from '@/server/vault/assignments-vault';

const BodySchema = z.object({
  newCode: z.string().max(64).optional(),
  generateRandom: z.boolean().optional(),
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

  const sessionPayload = readParticipantSessionCookie(req, mode);
  if (!sessionPayload) {
    return NextResponse.json({ error: 'Please unlock your secret before changing your recovery code.' }, { status: 401 });
  }

  const rateStatus = await consumeRateLimit(
    `change_code:${mode}:${sessionPayload.participantId}`,
    10,
    15 * 60 * 1000
  );
  if (!rateStatus.allowed) {
    return NextResponse.json(
      { error: 'Too many code change attempts. Please wait a few minutes.' },
      { status: 429 }
    );
  }

  const body = await parseJsonBody(req, BodySchema, {
    maxBytes: 4096,
    errorMessage: 'Invalid code rotation payload.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  try {
    const result = await changeRecoveryCode({
      mode,
      sessionPayload,
      newCode: parsed.newCode,
      generateRandom: parsed.generateRandom,
    });

    const res = NextResponse.json({
      ok: true,
      newCode: result.newCode,
    });
    setParticipantSessionCookie(res, mode, result.updatedSessionPayload);
    if (result.updatedPendingTicketPayload) {
      setPendingTicketCookie(res, mode, result.updatedPendingTicketPayload);
    }
    return res;
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to update recovery code.' }, { status: 500 });
  }
}
