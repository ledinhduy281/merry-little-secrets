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
import { changeRecoveryCode, VaultError } from '@/server/vault/assignments-vault';

const BodySchema = z.object({
  newCode: z.string().optional(),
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

  let parsed: z.infer<typeof BodySchema>;
  try {
    parsed = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Invalid code rotation payload.' }, { status: 400 });
  }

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
