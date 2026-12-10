import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import { buildIcsContent } from '@/lib/calendar';
import { resolveAuthorizedMode } from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();

  const mode = await resolveAuthorizedMode(req);
  if (!mode) {
    return NextResponse.json({ error: 'Không có quyền truy cập.' }, { status: 403 });
  }

  const event = await getPublicEventConfig(mode);
  if (!event) {
    return NextResponse.json({ error: 'Không tìm thấy sự kiện.' }, { status: 404 });
  }

  const ics = buildIcsContent(event);
  return new NextResponse(ics, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="christmas-gathering.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
