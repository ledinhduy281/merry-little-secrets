import type { PublicEventConfigDto, PublicParticipantDto } from '@/server/queries';
import type { PublicParticipantView } from '@/server/vault/assignments-vault';

export type SceneId =
  | 'welcome'
  | 'select'
  | 'confirm'
  | 'gift'
  | 'recipient'
  | 'event'
  | 'ticket'
  | 'community'
  | 'recover';

export interface BootstrapSessionInfo {
  recognized: boolean;
  participantId?: string;
  participantName?: string;
  ticketPending?: boolean;
  pendingRecoveryCode?: string;
  recipient?: PublicParticipantView;
}

export interface BootstrapPayload {
  mode: 'live' | 'sandbox';
  event: PublicEventConfigDto;
  stats: {
    total: number;
    drawn: number;
  };
  participants: PublicParticipantDto[];
  session: BootstrapSessionInfo;
}
