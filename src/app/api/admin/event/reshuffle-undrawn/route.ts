import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { parseJsonBody } from '@/server/request-guard';
import {
  reshuffleUndrawnAssignments,
  VaultError,
} from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

const BodySchema = z.object({
  mode: z.enum(['live', 'sandbox']).default('live'),
});

export async function POST(req: NextRequest) {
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
    errorMessage: 'Invalid request payload.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  try {
    const result = await reshuffleUndrawnAssignments(parsed.mode);
    await logAudit(parsed.mode, 'admin', 'admin_reshuffle_undrawn', {
      reshuffledUndrawnCount: result.reshuffledUndrawnCount,
      drawnCount: result.drawnCount,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Unable to reshuffle undrawn assignments right now.' },
      { status: 500 }
    );
  }
}
