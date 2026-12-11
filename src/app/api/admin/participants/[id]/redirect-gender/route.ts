import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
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
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Chưa đăng nhập quản trị viên.' }, { status: 401 });
  }

  let parsed: z.infer<typeof RedirectGenderSchema>;
  try {
    parsed = RedirectGenderSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Thông tin điều hướng không hợp lệ.' }, { status: 400 });
  }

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
      { error: 'Không thể điều hướng ghép cặp lúc này.' },
      { status: 500 }
    );
  }
}
