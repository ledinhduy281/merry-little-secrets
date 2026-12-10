import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { participants } from '@/db/schema';
import { readParticipantSessionCookie, resolveAuthorizedMode } from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';

const BodySchema = z.object({
  participantId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Không có quyền truy cập chế độ thử nghiệm.' }, { status: 403 });
  }

  let parsed: z.infer<typeof BodySchema>;
  try {
    parsed = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Thông tin thành viên không hợp lệ.' }, { status: 400 });
  }

  const event = await getPublicEventConfig(mode);
  if (!event || event.status !== 'open') {
    return NextResponse.json(
      {
        eligible: false,
        reason: 'EVENT_NOT_OPEN',
        message: 'Vòng bốc thăm Giáng sinh hiện chưa mở hoặc đã đóng.',
      },
      { status: 409 }
    );
  }

  const { db } = getDbContext();
  const rows = await db
    .select({
      id: participants.id,
      fullName: participants.fullName,
      hasDrawn: participants.hasDrawn,
    })
    .from(participants)
    .where(and(eq(participants.id, parsed.participantId), eq(participants.mode, mode)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return NextResponse.json(
      { eligible: false, reason: 'NOT_FOUND', message: 'Không tìm thấy tên thành viên.' },
      { status: 404 }
    );
  }

  if (row.hasDrawn) {
    const sess = readParticipantSessionCookie(req, mode);
    const sameSession =
      sess !== null &&
      sess.mode === mode &&
      sess.eventRound === event.eventRound &&
      sess.participantId === row.id;

    return NextResponse.json({
      eligible: false,
      alreadyDrawn: true,
      sameSession,
      message: sameSession
        ? 'Bạn đã mở quà trước đó trên trình duyệt này rồi.'
        : 'Tên này đã hoàn tất bốc thăm. Nếu bạn là người đó, hãy chọn “Xem lại bí mật của tôi” và nhập mã bí mật nhé!',
    });
  }

  return NextResponse.json({
    eligible: true,
    alreadyDrawn: false,
  });
}
