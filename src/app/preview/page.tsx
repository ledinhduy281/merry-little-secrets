import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { MerryExperience } from '@/components/experience/MerryExperience';
import type { BootstrapPayload } from '@/components/experience/types';
import {
  ADMIN_COOKIE_NAME,
  getParticipantSessionCookieName,
  getPendingTicketCookieName,
  type AdminSessionCookiePayload,
} from '@/server/auth';
import { openCookiePayload, sha256Hex } from '@/server/crypto';
import { getPublicEventConfig, getPublicParticipants } from '@/server/queries';
import {
  getRevealedRecipientForSession,
  type ParticipantSessionCookiePayload,
  type PendingTicketCookiePayload,
} from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

export default async function PreviewSandboxPage() {
  await ensureDatabaseInitialized();

  const cookieStore = await cookies();
  const adminRaw = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminPayload = openCookiePayload<AdminSessionCookiePayload>(adminRaw);
  if (!adminPayload) {
    redirect('/admin');
  }

  const { client } = getDbContext();
  const adminRes = await client.execute({
    sql: 'SELECT id, expires_at FROM admin_sessions WHERE id = ? AND token_hash = ? LIMIT 1',
    args: [adminPayload.sid, sha256Hex(adminPayload.token)],
  });
  const adminRow = adminRes.rows[0];
  if (!adminRow || Number(adminRow.expires_at) <= Date.now()) {
    redirect('/admin');
  }

  const [event, participants] = await Promise.all([
    getPublicEventConfig('sandbox'),
    getPublicParticipants('sandbox'),
  ]);

  if (!event) {
    throw new Error('Failed to load sandbox event configuration.');
  }

  const sessRaw = cookieStore.get(getParticipantSessionCookieName('sandbox'))?.value;
  const pendingRaw = cookieStore.get(getPendingTicketCookieName('sandbox'))?.value;

  const sessPayload = openCookiePayload<ParticipantSessionCookiePayload>(sessRaw);
  const pendingPayload = openCookiePayload<PendingTicketCookiePayload>(pendingRaw);

  let session: BootstrapPayload['session'] = { recognized: false };
  if (sessPayload) {
    const revealed = await getRevealedRecipientForSession({
      mode: 'sandbox',
      sessionPayload: sessPayload,
      pendingTicketPayload: pendingPayload,
    });
    if (revealed) {
      session = {
        recognized: true,
        participantId: revealed.giver.id,
        participantName: revealed.giver.fullName,
        ticketPending: revealed.ticketPending,
        pendingRecoveryCode: revealed.recoveryCode,
        recipient: revealed.recipient,
      };
    }
  }

  const initialData: BootstrapPayload = {
    mode: 'sandbox',
    event,
    stats: {
      total: participants.length,
      drawn: participants.filter((p) => p.hasDrawn).length,
    },
    participants,
    session,
  };

  return <MerryExperience initialData={initialData} />;
}
