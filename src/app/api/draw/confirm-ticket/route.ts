import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import {
  checkSameOrigin,
  clearPendingTicketCookie,
  readParticipantSessionCookie,
  resolveAuthorizedMode,
} from '@/server/auth';
import { confirmTicket, VaultError } from '@/server/vault/assignments-vault';

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 403 });
  }

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Không có quyền truy cập chế độ thử nghiệm.' }, { status: 403 });
  }

  const sessionPayload = readParticipantSessionCookie(req, mode);
  if (!sessionPayload) {
    return NextResponse.json({ error: 'Phiên của bạn không còn hợp lệ.' }, { status: 401 });
  }

  try {
    await confirmTicket(mode, sessionPayload);
    const res = NextResponse.json({ ok: true });
    clearPendingTicketCookie(res, mode);
    return res;
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Không thể hoàn tất vé bí mật.' }, { status: 500 });
  }
}
