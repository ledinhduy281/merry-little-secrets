import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { adminSessions } from '@/db/schema';
import {
  ADMIN_COOKIE_NAME,
  adminCookieOptions,
  checkSameOrigin,
  getAuthenticatedAdmin,
} from '@/server/auth';

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (admin) {
    const { db } = getDbContext();
    await db.delete(adminSessions).where(eq(adminSessions.id, admin.sid));
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, '', adminCookieOptions(0));
  return res;
}
