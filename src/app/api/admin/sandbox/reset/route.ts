import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { resetSandboxFromLive } from '@/server/vault/assignments-vault';

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const res = await resetSandboxFromLive();
  await logAudit('sandbox', 'admin', 'sandbox_reset', res);
  return NextResponse.json({ ok: true, ...res });
}
