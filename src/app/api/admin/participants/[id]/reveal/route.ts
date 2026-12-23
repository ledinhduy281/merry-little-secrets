import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { parseJsonBody } from '@/server/request-guard';
import { revealSingleAssignmentForAdmin, VaultError } from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

const RevealBodySchema = z.object({
  confirm: z.literal(true),
  mode: z.enum(['live', 'sandbox']).default('live'),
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

  const body = await parseJsonBody(req, RevealBodySchema, {
    maxBytes: 4096,
    errorMessage: 'Explicit confirmation is required before revealing a pairing.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const { id } = await context.params;

  try {
    const result = await revealSingleAssignmentForAdmin(parsed.mode, id);
    await logAudit(parsed.mode, 'admin', 'admin_reveal_single_assignment', {
      giverId: result.giver.id,
      giverName: result.giver.fullName,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Unable to look up pairing right now.' },
      { status: 500 }
    );
  }
}
