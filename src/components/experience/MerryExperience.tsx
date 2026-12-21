'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { FlaskConical, RotateCcw, ShieldCheck } from 'lucide-react';
import { AmbientChristmasScene } from '@/components/ambient/AmbientChristmasScene';
import { AudioPlayer } from '@/components/ambient/AudioPlayer';
import { DraftTeaserScene } from '@/components/scenes/DraftTeaserScene';
import { Scene01Welcome } from '@/components/scenes/Scene01Welcome';
import { Scene02IdentitySelect } from '@/components/scenes/Scene02IdentitySelect';
import { Scene03Confirmation } from '@/components/scenes/Scene03Confirmation';
import { Scene04GiftReveal } from '@/components/scenes/Scene04GiftReveal';
import { Scene05Recipient } from '@/components/scenes/Scene05Recipient';
import { Scene06EventInfo } from '@/components/scenes/Scene06EventInfo';
import { Scene07RecoveryTicket } from '@/components/scenes/Scene07RecoveryTicket';
import { Scene08Community } from '@/components/scenes/Scene08Community';
import { RecoveryScene } from '@/components/scenes/RecoveryScene';
import { LanguageProvider, LanguageToggle, useLanguage } from '@/lib/i18n';
import type { BootstrapPayload, SceneId } from './types';
import type { CharacterConfig } from '@/components/characters/types';
import type { PublicParticipantDto } from '@/server/queries';
import type { PublicParticipantView } from '@/server/vault/assignments-vault';

interface MerryExperienceProps {
  initialData: BootstrapPayload;
}

const ANIM_PREF_KEY = 'mls_anim_pref_v1';

export function MerryExperience({ initialData }: MerryExperienceProps) {
  return (
    <LanguageProvider>
      <MerryExperienceInner initialData={initialData} />
    </LanguageProvider>
  );
}

function MerryExperienceInner({ initialData }: MerryExperienceProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [data, setData] = useState<BootstrapPayload>(initialData);
  const [scene, setScene] = useState<SceneId>(() => {
    if (
      initialData.session.recognized &&
      initialData.session.ticketPending &&
      initialData.session.pendingRecoveryCode
    ) {
      return 'ticket';
    }
    return 'welcome';
  });

  const [selectedId, setSelectedId] = useState<string | null>(
    initialData.session.participantId ?? null
  );
  const [giver, setGiver] = useState<PublicParticipantDto | null>(() => {
    if (!initialData.session.participantId) return null;
    return (
      initialData.participants.find((p) => p.id === initialData.session.participantId) ?? null
    );
  });
  const [revealedRecipient, setRevealedRecipient] = useState<PublicParticipantView | null>(
    initialData.session.recipient ?? null
  );
  const [recoveryCode, setRecoveryCode] = useState<string | null>(
    initialData.session.pendingRecoveryCode ?? null
  );
  const [ticketPending, setTicketPending] = useState<boolean>(
    Boolean(initialData.session.ticketPending)
  );

  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [animationsEnabled, setAnimationsEnabled] = useState(
    initialData.event.animationsEnabledDefault
  );
  const [resettingSandbox, setResettingSandbox] = useState(false);

  const modeQuery = data.mode === 'sandbox' ? '?mode=sandbox' : '';

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ANIM_PREF_KEY);
      if (saved === 'off') setAnimationsEnabled(false);
      else if (saved === 'on') setAnimationsEnabled(true);
    } catch {
      // Ignore
    }
  }, []);

  const handleToggleAnimations = (enabled: boolean) => {
    setAnimationsEnabled(enabled);
    try {
      localStorage.setItem(ANIM_PREF_KEY, enabled ? 'on' : 'off');
    } catch {
      // Ignore
    }
  };

  const refreshBootstrap = useCallback(async () => {
    const res = await fetch(`/api/public/bootstrap${modeQuery}`, { cache: 'no-store' });
    if (!res.ok) return;
    const json = (await res.json()) as BootstrapPayload;
    setData(json);
    if (json.session.recognized && json.session.recipient) {
      setRevealedRecipient(json.session.recipient);
      setTicketPending(Boolean(json.session.ticketPending));
      if (json.session.pendingRecoveryCode) {
        setRecoveryCode(json.session.pendingRecoveryCode);
      }
    }
  }, [modeQuery]);

  const selectedParticipant = useMemo(
    () => data.participants.find((p) => p.id === selectedId) ?? giver,
    [data.participants, selectedId, giver]
  );

  const selectedIndex = useMemo(
    () => data.participants.findIndex((p) => p.id === (selectedParticipant?.id ?? '')),
    [data.participants, selectedParticipant]
  );

  const recipientIndex = useMemo(
    () => data.participants.findIndex((p) => p.id === (revealedRecipient?.id ?? '')),
    [data.participants, revealedRecipient]
  );

  // Scene 03 -> verify eligibility before entering Scene 04
  const handleVerifyEligibility = async () => {
    if (!selectedParticipant) return;
    setVerifyLoading(true);
    setVerifyError(null);
    try {
      const res = await fetch(`/api/draw/verify-eligibility${modeQuery}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId: selectedParticipant.id }),
      });
      const json = (await res.json()) as {
        eligible?: boolean;
        alreadyDrawn?: boolean;
        sameSession?: boolean;
        message?: string;
        error?: string;
      };

      if (res.ok && json.eligible) {
        setGiver(selectedParticipant);
        setScene('gift');
        return;
      }

      if (json.alreadyDrawn && json.sameSession) {
        await refreshBootstrap();
        setScene('recipient');
        return;
      }

      setVerifyError(
        json.message ||
          json.error ||
          (isEn
            ? 'This participant has already drawn. Use your secret code to view it again!'
            : 'Thành viên này đã bốc thăm trước đó. Hãy dùng mã bí mật để xem lại nhé!')
      );
      await refreshBootstrap();
    } catch {
      setVerifyError(
        isEn
          ? 'Could not verify status right now. Please try again!'
          : 'Không thể kiểm tra trạng thái lúc này. Bạn thử lại giúp mình nhé!'
      );
    } finally {
      setVerifyLoading(false);
    }
  };

  // Scene 04 -> atomic claim
  const handleClaimGift = async (): Promise<PublicParticipantView | null> => {
    const activeGiver = giver ?? selectedParticipant;
    if (!activeGiver) return null;

    try {
      const res = await fetch(`/api/draw/claim${modeQuery}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId: activeGiver.id }),
      });
      const json = (await res.json()) as {
        giver?: PublicParticipantDto;
        recipient?: PublicParticipantView;
        ticketPending?: boolean;
        recoveryCode?: string;
        error?: string;
      };

      if (!res.ok || !json.recipient) {
        return null;
      }

      if (json.giver) setGiver(json.giver);
      setRevealedRecipient(json.recipient);
      setTicketPending(Boolean(json.ticketPending));
      if (json.recoveryCode) setRecoveryCode(json.recoveryCode);
      await refreshBootstrap();
      return json.recipient;
    } catch {
      return null;
    }
  };

  // Scene 07 -> change code
  const handleChangeCode = async (payload: { newCode?: string; generateRandom?: boolean }) => {
    try {
      const res = await fetch(`/api/draw/change-code${modeQuery}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; newCode?: string; error?: string };
      if (!res.ok || !json.newCode) {
        return {
          ok: false,
          error: json.error || (isEn ? 'The new secret code is invalid.' : 'Mã bí mật mới chưa hợp lệ.'),
        };
      }
      setRecoveryCode(json.newCode);
      return { ok: true, newCode: json.newCode };
    } catch {
      return {
        ok: false,
        error: isEn
          ? 'Could not change your code right now. Please try again!'
          : 'Chưa thể đổi mã lúc này. Bạn thử lại nhé!',
      };
    }
  };

  // Scene 07 -> Hoàn tất
  const handleFinishTicket = async () => {
    await fetch(`/api/draw/confirm-ticket${modeQuery}`, { method: 'POST' });
    setTicketPending(false);
    setRecoveryCode(null);
    await refreshBootstrap();
    setScene('community');
  };

  // Recovery flow
  const handleRecover = async (participantId: string, code: string) => {
    try {
      const res = await fetch(`/api/recover${modeQuery}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId, recoveryCode: code }),
      });
      const json = (await res.json()) as {
        giver?: PublicParticipantDto;
        recipient?: PublicParticipantDto;
        error?: string;
      };

      if (!res.ok || !json.recipient) {
        return {
          ok: false,
          error: json.error || (isEn ? 'Incorrect secret code.' : 'Mã bí mật chưa đúng.'),
        };
      }

      if (json.giver) setGiver(json.giver);
      setRevealedRecipient(json.recipient);
      setTicketPending(false);
      setRecoveryCode(null);
      await refreshBootstrap();
      setScene('recipient');
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: isEn
          ? 'Could not connect to the server. Please try again!'
          : 'Không thể kết nối máy chủ. Bạn thử lại nhé!',
      };
    }
  };

  // Scene 08 -> save own avatar
  const handleSaveMyAvatar = async (config: CharacterConfig) => {
    try {
      const res = await fetch(`/api/draw/my-avatar${modeQuery}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characterConfig: config }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        return {
          ok: false,
          error: json.error ?? (isEn ? 'Could not save your avatar right now.' : 'Chưa thể lưu hình đại diện lúc này.'),
        };
      }
      await refreshBootstrap();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: isEn
          ? 'Could not connect to the server. Please try again!'
          : 'Không thể kết nối máy chủ. Bạn thử lại nhé!',
      };
    }
  };

  // Sandbox reset inside /preview
  const handleResetSandbox = async () => {
    setResettingSandbox(true);
    try {
      await fetch('/api/admin/sandbox/reset', { method: 'POST' });
      setSelectedId(null);
      setGiver(null);
      setRevealedRecipient(null);
      setRecoveryCode(null);
      setTicketPending(false);
      setScene('welcome');
      await refreshBootstrap();
    } finally {
      setResettingSandbox(false);
    }
  };

  const isDraftLive = data.mode === 'live' && data.event.status === 'draft';

  return (
    <MotionConfig reducedMotion={animationsEnabled ? 'user' : 'always'}>
      <div
        className={`relative flex min-h-dvh w-full flex-col ${
          animationsEnabled ? 'mls-animate' : ''
        }`}
      >
        <AmbientChristmasScene animationsEnabled={animationsEnabled} />

        {/* Sandbox Banner when testing via /preview */}
        {data.mode === 'sandbox' && (
          <div className="relative z-30 border-b border-[#C7A66B]/45 bg-[#234D3C] px-4 py-2 text-xs text-[#FAF6EF] safe-pt">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                <FlaskConical className="h-4 w-4 text-[#E2C78E]" />
                <span>
                  {isEn
                    ? 'Sandbox Preview Mode — Live event data remains untouched.'
                    : 'Chế độ thử nghiệm (Sandbox) — Dữ liệu thực tế vẫn giữ nguyên ở trạng thái Nháp.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={resettingSandbox}
                  onClick={handleResetSandbox}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FAF6EF]/15 px-3 py-1 font-semibold transition hover:bg-[#FAF6EF]/25"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {resettingSandbox
                      ? isEn
                        ? 'Resetting…'
                        : 'Đang đặt lại…'
                      : isEn
                      ? 'Reset sandbox'
                      : 'Đặt lại thử nghiệm'}
                  </span>
                </button>
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 rounded-full bg-[#C7A66B] px-3 py-1 font-semibold text-[#234D3C] transition hover:bg-[#E2C78E]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Admin' : 'Về Quản trị'}</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Top-right clean VI / EN language toggle utility row */}
        <div
          className={`relative z-20 mx-auto flex w-full max-w-5xl justify-end px-4 pt-3 sm:px-6 sm:pt-4 ${
            data.mode === 'sandbox' ? '' : 'safe-pt'
          }`}
        >
          <LanguageToggle />
        </div>

        <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-4 pt-3 sm:px-6 sm:pt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={isDraftLive ? 'draft-teaser' : scene}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="w-full"
            >
              {isDraftLive ? (
                <DraftTeaserScene event={data.event} participants={data.participants} />
              ) : scene === 'welcome' ? (
                <Scene01Welcome
                  event={data.event}
                  stats={data.stats}
                  participants={data.participants}
                  session={data.session}
                  onStartDraw={() => setScene('select')}
                  onGoRecover={() => setScene('recover')}
                  onGoRecognizedSecret={() => {
                    if (ticketPending && recoveryCode) setScene('ticket');
                    else setScene('recipient');
                  }}
                  onGoCommunity={() => setScene('community')}
                />
              ) : scene === 'select' ? (
                <Scene02IdentitySelect
                  participants={data.participants}
                  selectedId={selectedId}
                  onSelect={(p) => {
                    setSelectedId(p?.id ?? null);
                    setVerifyError(null);
                  }}
                  onContinue={() => {
                    if (selectedParticipant) {
                      setVerifyError(null);
                      setScene('confirm');
                    }
                  }}
                  onBack={() => setScene('welcome')}
                  onGoRecover={() => setScene('recover')}
                />
              ) : scene === 'confirm' && selectedParticipant ? (
                <Scene03Confirmation
                  participant={selectedParticipant}
                  participantIndex={selectedIndex}
                  loading={verifyLoading}
                  errorMsg={verifyError}
                  onConfirm={handleVerifyEligibility}
                  onWrongName={() => {
                    setVerifyError(null);
                    setScene('select');
                  }}
                  onGoRecover={() => setScene('recover')}
                />
              ) : scene === 'gift' && (giver ?? selectedParticipant) ? (
                <Scene04GiftReveal
                  giver={(giver ?? selectedParticipant)!}
                  revealedRecipient={revealedRecipient}
                  recipientIndex={recipientIndex}
                  animationsEnabled={animationsEnabled}
                  onClaimGift={handleClaimGift}
                  onContinue={() => setScene('event')}
                />
              ) : scene === 'recipient' && revealedRecipient ? (
                <Scene05Recipient
                  recipient={revealedRecipient}
                  recipientIndex={recipientIndex}
                  isReturningView={!ticketPending}
                  onContinue={() => setScene('event')}
                  onGoCommunity={() => setScene('community')}
                />
              ) : scene === 'event' ? (
                <Scene06EventInfo
                  event={data.event}
                  ticketPending={ticketPending && Boolean(recoveryCode)}
                  onContinue={() => {
                    if (ticketPending && recoveryCode) {
                      setScene('ticket');
                    } else {
                      setScene('community');
                    }
                  }}
                  onBack={revealedRecipient ? () => setScene('recipient') : undefined}
                />
              ) : scene === 'ticket' && recoveryCode ? (
                <Scene07RecoveryTicket
                  participantName={
                    giver?.fullName ?? data.session.participantName ?? (isEn ? 'You' : 'Bạn')
                  }
                  recoveryCode={recoveryCode}
                  onChangeCode={handleChangeCode}
                  onFinishTicket={handleFinishTicket}
                />
              ) : scene === 'recover' ? (
                <RecoveryScene
                  participants={data.participants}
                  onRecover={handleRecover}
                  onBack={() => setScene('welcome')}
                />
              ) : (
                <Scene08Community
                  participants={data.participants}
                  stats={data.stats}
                  recognizedParticipantId={data.session.participantId}
                  onGoEventInfo={() => setScene('event')}
                  onGoMySecret={() => {
                    if (data.session.recognized && revealedRecipient) {
                      setScene('recipient');
                    } else {
                      setScene('recover');
                    }
                  }}
                  onSaveMyAvatar={
                    data.session.recognized ? handleSaveMyAvatar : undefined
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <AudioPlayer
          musicEnabledDefault={data.event.musicEnabledDefault}
          customAudioUrl={data.event.customAudioUrl}
          animationsEnabled={animationsEnabled}
          onToggleAnimations={handleToggleAnimations}
        />
      </div>
    </MotionConfig>
  );
}
