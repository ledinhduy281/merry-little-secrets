import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import { getAuthenticatedAdmin } from '@/server/auth';
import {
  getPublicEventConfig,
  getPublicParticipants,
  getRecentAuditLogs,
} from '@/server/queries';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();
  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const [liveEvent, liveParticipants, sandboxEvent, sandboxParticipants, auditLogs] =
    await Promise.all([
      getPublicEventConfig('live'),
      getPublicParticipants('live'),
      getPublicEventConfig('sandbox'),
      getPublicParticipants('sandbox'),
      getRecentAuditLogs('live', 50),
    ]);

  const liveTotal = liveParticipants.length;
  const liveDrawn = liveParticipants.filter((p) => p.hasDrawn).length;
  const sandboxTotal = sandboxParticipants.length;
  const sandboxDrawn = sandboxParticipants.filter((p) => p.hasDrawn).length;

  return NextResponse.json({
    admin: { username: admin.username },
    event: liveEvent,
    stats: {
      total: liveTotal,
      drawn: liveDrawn,
      remaining: Math.max(0, liveTotal - liveDrawn),
      completionPercent: liveTotal > 0 ? Math.round((liveDrawn / liveTotal) * 100) : 0,
    },
    participants: liveParticipants,
    sandbox: {
      event: sandboxEvent,
      participants: sandboxParticipants,
      stats: {
        total: sandboxTotal,
        drawn: sandboxDrawn,
        remaining: Math.max(0, sandboxTotal - sandboxDrawn),
      },
    },
    auditLogs,
  });
}
