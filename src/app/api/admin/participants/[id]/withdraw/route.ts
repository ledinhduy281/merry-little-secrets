import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { getPublicParticipants } from '@/server/queries';
import { parseJsonBody } from '@/server/request-guard';
import { VaultError, withdrawParticipantAndSplice } from '@/server/vault/assignments-vault';

const BodySchema = z.object({
  confirm: z.literal(true),
  mode: z.enum(['live', 'sandbox']).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const body = await parseJsonBody(req, BodySchema, {
    maxBytes: 4096,
    errorMessage: 'Explicit confirmation is required before withdrawing and splicing the cycle.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const mode = parsed.mode ?? 'live';
  const { id } = await context.params;

  try {
    const result = await withdrawParticipantAndSplice(mode, id);

    // Log ONLY non-sensitive metadata (never log recipient IDs/names)
    await logAudit(mode, 'admin', 'participant_withdrawn', {
      participantId: id,
      withdrawnName: result.withdrawnName,
      reopenedCount: result.reopenedParticipants.length,
    });

    const list = await getPublicParticipants(mode);
    return NextResponse.json({
      ok: true,
      ...result,
      participants: list,
    });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Unable to withdraw and splice the cycle right now.' },
      { status: 500 }
    );
  }
}
