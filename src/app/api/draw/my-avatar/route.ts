import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { eventConfig, participants, participantSessions } from '@/db/schema';
import { CharacterConfigSchema } from '@/components/characters/schema';
import { logAudit } from '@/server/audit';
import {
  checkSameOrigin,
  readParticipantSessionCookie,
  resolveAuthorizedMode,
} from '@/server/auth';
import { sha256Hex } from '@/server/crypto';

const BodySchema = z.object({
  characterConfig: CharacterConfigSchema,
});

export async function PATCH(req: NextRequest) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 403 });
  }

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Không có quyền truy cập chế độ thử nghiệm.' }, { status: 403 });
  }

  const sessionPayload = readParticipantSessionCookie(req, mode);
  if (!sessionPayload || sessionPayload.mode !== mode) {
    return NextResponse.json(
      { error: 'Bạn cần hoàn tất bốc thăm hoặc mở khóa bí mật trước khi chỉnh hình đại diện.' },
      { status: 401 }
    );
  }

  let parsed: z.infer<typeof BodySchema>;
  try {
    parsed = BodySchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { error: 'Cấu hình hình đại diện không hợp lệ.' },
      { status: 400 }
    );
  }

  const { db } = getDbContext();
  const cfgRows = await db
    .select({ eventRound: eventConfig.eventRound, status: eventConfig.status })
    .from(eventConfig)
    .where(eq(eventConfig.mode, mode))
    .limit(1);

  const cfg = cfgRows[0];
  if (!cfg || cfg.eventRound !== sessionPayload.eventRound) {
    return NextResponse.json({ error: 'Phiên của bạn không còn hợp lệ.' }, { status: 401 });
  }
  if (cfg.status === 'archived') {
    return NextResponse.json(
      { error: 'Sự kiện đã lưu trữ nên không thể chỉnh sửa hình đại diện nữa.' },
      { status: 409 }
    );
  }

  const sessRows = await db
    .select({ id: participantSessions.id, expiresAt: participantSessions.expiresAt })
    .from(participantSessions)
    .where(
      and(
        eq(participantSessions.id, sessionPayload.sid),
        eq(participantSessions.mode, mode),
        eq(participantSessions.eventRound, sessionPayload.eventRound),
        eq(participantSessions.participantId, sessionPayload.participantId),
        eq(participantSessions.tokenHash, sha256Hex(sessionPayload.token))
      )
    )
    .limit(1);

  const sessRow = sessRows[0];
  if (!sessRow || sessRow.expiresAt <= Date.now()) {
    return NextResponse.json({ error: 'Phiên của bạn đã hết hạn.' }, { status: 401 });
  }

  const serialized = JSON.stringify(parsed.characterConfig);
  await db
    .update(participants)
    .set({
      characterConfigJson: serialized,
      updatedAt: Date.now(),
    })
    .where(
      and(
        eq(participants.id, sessionPayload.participantId),
        eq(participants.mode, mode)
      )
    );

  await logAudit(mode, 'system', 'participant_avatar_updated', {
    participantId: sessionPayload.participantId,
  });

  return NextResponse.json({
    ok: true,
    participantId: sessionPayload.participantId,
    characterConfigJson: serialized,
  });
}
