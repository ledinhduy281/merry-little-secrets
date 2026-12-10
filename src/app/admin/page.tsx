import { cookies } from 'next/headers';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { ADMIN_COOKIE_NAME, type AdminSessionCookiePayload } from '@/server/auth';
import { openCookiePayload, sha256Hex } from '@/server/crypto';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  await ensureDatabaseInitialized();

  const cookieStore = await cookies();
  const adminRaw = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const payload = openCookiePayload<AdminSessionCookiePayload>(adminRaw);

  let isAuthenticated = false;
  if (payload) {
    const { client } = getDbContext();
    const res = await client.execute({
      sql: 'SELECT id, expires_at FROM admin_sessions WHERE id = ? AND token_hash = ? LIMIT 1',
      args: [payload.sid, sha256Hex(payload.token)],
    });
    const row = res.rows[0];
    if (row && Number(row.expires_at) > Date.now()) {
      isAuthenticated = true;
    }
  }

  return <AdminDashboard initialAuthenticated={isAuthenticated} />;
}
