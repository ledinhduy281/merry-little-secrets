import { cookies } from 'next/headers';
import { ensureDatabaseInitialized } from '@/db/init';
import { MerryExperience } from '@/components/experience/MerryExperience';
import type { BootstrapPayload } from '@/components/experience/types';
import {
  getParticipantSessionCookieName,
  getPendingTicketCookieName,
} from '@/server/auth';
import { openCookiePayload } from '@/server/crypto';
import { getPublicEventConfig, getPublicParticipants } from '@/server/queries';
import {
  getRevealedRecipientForSession,
  type ParticipantSessionCookiePayload,
  type PendingTicketCookiePayload,
} from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await ensureDatabaseInitialized();

  const [event, participants] = await Promise.all([
    getPublicEventConfig('live'),
    getPublicParticipants('live'),
  ]);

  if (!event) {
    throw new Error('Failed to load event configuration.');
  }

  const cookieStore = await cookies();
  const sessRaw = cookieStore.get(getParticipantSessionCookieName('live'))?.value;
  const pendingRaw = cookieStore.get(getPendingTicketCookieName('live'))?.value;

  const sessPayload = openCookiePayload<ParticipantSessionCookiePayload>(sessRaw);
  const pendingPayload = openCookiePayload<PendingTicketCookiePayload>(pendingRaw);

  let session: BootstrapPayload['session'] = { recognized: false };
  if (sessPayload) {
    const revealed = await getRevealedRecipientForSession({
      mode: 'live',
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
    mode: 'live',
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
