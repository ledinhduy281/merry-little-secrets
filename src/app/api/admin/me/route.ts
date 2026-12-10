import { NextRequest, NextResponse } from 'next/server';
import { ensureDatabaseInitialized } from '@/db/init';
import { getAuthenticatedAdmin } from '@/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();
  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, username: admin.username });
}
