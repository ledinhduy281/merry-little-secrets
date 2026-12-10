import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  readParticipantSessionCookie,
  readPendingTicketCookie,
  resolveAuthorizedMode,
} from '@/server/auth';
import { getPublicEventConfig, getPublicParticipants } from '@/server/queries';
import { getRevealedRecipientForSession } from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Không có quyền truy cập chế độ thử nghiệm.' }, { status: 403 });
  }

  const [event, participantList] = await Promise.all([
    getPublicEventConfig(mode),
    getPublicParticipants(mode),
  ]);

  if (!event) {
    return NextResponse.json({ error: 'Chưa khởi tạo sự kiện.' }, { status: 500 });
  }

  const drawnCount = participantList.filter((p) => p.hasDrawn).length;
  const sessionCookie = readParticipantSessionCookie(req, mode);
  const pendingCookie = readPendingTicketCookie(req, mode);

  let sessionInfo: {
    recognized: boolean;
    participantId?: string;
    participantName?: string;
    ticketPending?: boolean;
    pendingRecoveryCode?: string;
    recipient?: {
      id: string;
      fullName: string;
      characterConfigJson: string;
      hasDrawn: boolean;
    };
  } = { recognized: false };

  if (sessionCookie) {
    const revealed = await getRevealedRecipientForSession({
      mode,
      sessionPayload: sessionCookie,
      pendingTicketPayload: pendingCookie,
    });
    if (revealed) {
      sessionInfo = {
        recognized: true,
        participantId: revealed.giver.id,
        participantName: revealed.giver.fullName,
        ticketPending: revealed.ticketPending,
        pendingRecoveryCode: revealed.recoveryCode,
        recipient: revealed.recipient,
      };
    }
  }

  return NextResponse.json({
    mode,
    event,
    stats: {
      total: participantList.length,
      drawn: drawnCount,
    },
    participants: participantList,
    session: sessionInfo,
  });
}
