import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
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
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Chưa đăng nhập quản trị viên.' }, { status: 401 });
  }

  let parsed: z.infer<typeof BodySchema>;
  try {
    parsed = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Dữ liệu yêu cầu không hợp lệ.' }, { status: 400 });
  }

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
      { error: 'Không thể xáo trộn lại danh sách chưa bốc lúc này.' },
      { status: 500 }
    );
  }
}
