import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { parseJsonBody } from '@/server/request-guard';
import {
  redirectUndrawnRecipientByGender,
  VaultError,
} from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

const RedirectGenderSchema = z.object({
  mode: z.enum(['live', 'sandbox']).default('live'),
  targetGender: z.enum(['feminine', 'masculine']),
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

  const body = await parseJsonBody(req, RedirectGenderSchema, {
    maxBytes: 4096,
    errorMessage: 'Invalid redirect request.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const { id } = await context.params;

  try {
    const result = await redirectUndrawnRecipientByGender(
      parsed.mode,
      id,
      parsed.targetGender
    );
    await logAudit(parsed.mode, 'admin', 'admin_redirect_undrawn_recipient_gender', {
      participantId: id,
      targetGender: parsed.targetGender,
      swapped: result.swapped,
      alreadyMatched: result.alreadyMatched,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Unable to redirect pairing right now.' },
      { status: 500 }
    );
  }
}
