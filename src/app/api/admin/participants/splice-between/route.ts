import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import {
  spliceParticipantBetweenPair,
  VaultError,
} from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

const BodySchema = z.object({
  mode: z.enum(['live', 'sandbox']).default('live'),
  fullName: z.string().trim().min(1).max(80),
  characterConfigJson: z.string().min(2),
  giverId: z.string().uuid(),
  recipientId: z.string().uuid(),
  reopenEventIfClosed: z.boolean().optional(),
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
    JSON.parse(parsed.characterConfigJson);
  } catch {
    return NextResponse.json({ error: 'Dữ liệu chèn thành viên không hợp lệ.' }, { status: 400 });
  }

  try {
    const result = await spliceParticipantBetweenPair(parsed.mode, {
      fullName: parsed.fullName,
      characterConfigJson: parsed.characterConfigJson,
      giverId: parsed.giverId,
      recipientId: parsed.recipientId,
      reopenEventIfClosed: parsed.reopenEventIfClosed,
    });
    await logAudit(parsed.mode, 'admin', 'admin_participant_spliced_between', {
      participantId: result.participantId,
      fullName: result.fullName,
      totalParticipants: result.totalParticipants,
      eventStatus: result.eventStatus,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Không thể chèn thành viên mới lúc này.' },
      { status: 500 }
    );
  }
}
