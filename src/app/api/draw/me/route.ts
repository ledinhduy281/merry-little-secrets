import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  readParticipantSessionCookie,
  readPendingTicketCookie,
  resolveAuthorizedMode,
} from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';
import { getRevealedRecipientForSession } from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Không có quyền truy cập chế độ thử nghiệm.' }, { status: 403 });
  }

  const sessionPayload = readParticipantSessionCookie(req, mode);
  if (!sessionPayload) {
    return NextResponse.json({ recognized: false }, { status: 401 });
  }

  const pendingPayload = readPendingTicketCookie(req, mode);
  const revealed = await getRevealedRecipientForSession({
    mode,
    sessionPayload,
    pendingTicketPayload: pendingPayload,
  });

  if (!revealed) {
    return NextResponse.json({ recognized: false }, { status: 401 });
  }

  const event = await getPublicEventConfig(mode);
  return NextResponse.json({
    recognized: true,
    giver: revealed.giver,
    recipient: revealed.recipient,
    ticketPending: revealed.ticketPending,
    recoveryCode: revealed.recoveryCode,
    event,
  });
}
