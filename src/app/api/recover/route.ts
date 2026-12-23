import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  checkSameOrigin,
  getClientIpHash,
  resolveAuthorizedMode,
  setParticipantSessionCookie,
} from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';
import { recoverWithCode, VaultError } from '@/server/vault/assignments-vault';

const BodySchema = z.object({
  participantId: z.string().min(1),
  recoveryCode: z.string().min(1),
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
    return NextResponse.json(
      { error: 'Please select your name and enter your recovery code.' },
      { status: 400 }
    );
  }

  try {
    const result = await recoverWithCode({
      mode,
      participantId: parsed.participantId,
      rawCode: parsed.recoveryCode,
      ipHash: getClientIpHash(req),
    });

    const event = await getPublicEventConfig(mode);
    const res = NextResponse.json({
      giver: result.giver,
      recipient: result.recipient,
      event,
    });
    setParticipantSessionCookie(res, mode, result.sessionCookiePayload);
    return res;
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Unable to unlock your secret right now. Please try again.' },
      { status: 500 }
    );
  }
}
