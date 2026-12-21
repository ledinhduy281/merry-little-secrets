'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Gift, KeyRound, Sparkles, Users } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { selectFeaturedHeroParticipants } from './featured-hero';
import { resolveLocalizedEventCopy, useLanguage } from '@/lib/i18n';
import type { BootstrapSessionInfo } from '@/components/experience/types';
import type { PublicEventConfigDto, PublicParticipantDto } from '@/server/queries';

interface Scene01WelcomeProps {
  event: PublicEventConfigDto;
  stats: { total: number; drawn: number };
  participants: PublicParticipantDto[];
  session: BootstrapSessionInfo;
  onStartDraw: () => void;
  onGoRecover: () => void;
  onGoRecognizedSecret: () => void;
  onGoCommunity: () => void;
}

export function Scene01Welcome({
  event,
  stats,
  participants,
  session,
  onStartDraw,
  onGoRecover,
  onGoRecognizedSecret,
  onGoCommunity,
}: Scene01WelcomeProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const copy = resolveLocalizedEventCopy(event, locale);
  const pct = stats.total > 0 ? Math.round((stats.drawn / stats.total) * 100) : 0;
  const featured = selectFeaturedHeroParticipants(participants);
  const isClosedOrArchived = event.status === 'closed' || event.status === 'archived';

  return (
    <section className="card-paper relative mx-auto w-full max-w-3xl overflow-hidden rounded-[2rem] px-5 py-8 text-center sm:px-10 sm:py-12">
      <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-4 py-1 text-xs font-medium text-[#6B5144]">
        <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
        <span>{copy.eventName}</span>
      </div>

      <p className="font-editorial text-xl italic text-[#9E3545] sm:text-2xl">
        {copy.welcomeHeadline}
      </p>
      <h1 className="font-editorial mt-1 text-3xl font-semibold tracking-tight text-[#234D3C] sm:text-5xl">
        {copy.siteTitle}
      </h1>

      <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-[#2B2420] sm:text-lg">
        “{copy.welcomeSubtext}”
      </p>
      <p className="mt-1.5 text-sm font-medium text-[#6B5144]">
        {isEn
          ? `${stats.total} people. ${stats.total} gifts. ${stats.total} little secrets.`
          : `${stats.total} người. ${stats.total} món quà. ${stats.total} bí mật nhỏ.`}
      </p>

      {/* Living animated characters vignette */}
      <div className="my-6 flex items-end justify-center gap-0 sm:gap-2">
        {featured.map((p, idx) => {
          const fallbackIdx = Math.max(
            0,
            participants.findIndex((item) => item.id === p.id),
          );
          return (
            <div
              key={p.id}
              className={idx === 1 ? 'z-10' : '-mx-2 opacity-95 sm:-mx-1'}
            >
              <CharacterSvg
                config={parseCharacterConfig(p.characterConfigJson, fallbackIdx)}
                size={idx === 1 ? 168 : 136}
                className={
                  idx === 1
                    ? 'h-auto w-[118px] sm:w-[158px]'
                    : 'h-auto w-[92px] sm:w-[128px]'
                }
                seedOffset={idx + 2}
                playEntrance
              />
            </div>
          );
        })}
      </div>

      {/* Live DB-backed progress bar */}
      <div className="mx-auto mb-7 max-w-md rounded-2xl border border-[#C7A66B]/30 bg-[#FAF6EF]/90 px-4 py-3.5">
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-[#6B5144] sm:text-sm">
          <span>
            <strong className="text-[#234D3C]">
              {stats.drawn}/{stats.total}
            </strong>{' '}
            {isEn ? 'members have drawn' : 'thành viên đã bốc thăm'}
          </span>
          <span className="text-[#9E3545]">{pct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8DFD1]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#234D3C] via-[#31644F] to-[#C7A66B]"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Primary & Secondary CTAs */}
      {session.recognized ? (
        <div className="mx-auto mb-5 max-w-md rounded-2xl border border-[#234D3C]/20 bg-[#234D3C]/5 px-4 py-3 text-sm text-[#234D3C]">
          {isEn ? 'Welcome back, ' : 'Chào mừng trở lại, '}
          <span className="font-handwritten text-xl font-bold">{session.participantName}</span>!
        </div>
      ) : null}

      <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
        {session.recognized ? (
          <button
            type="button"
            onClick={onGoRecognizedSecret}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-7 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.6)] transition hover:-translate-y-0.5 hover:bg-[#31644F] active:translate-y-0 sm:w-auto"
          >
            <Gift className="h-5 w-5 text-[#E2C78E]" />
            <span>{isEn ? 'View my secret' : 'Xem lại bí mật của tôi'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : !isClosedOrArchived ? (
          <button
            type="button"
            onClick={onStartDraw}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-8 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.6)] transition hover:-translate-y-0.5 hover:bg-[#31644F] active:translate-y-0 sm:w-auto"
          >
            <Gift className="h-5 w-5 text-[#E2C78E]" />
            <span>{isEn ? "Let's begin!" : 'Bắt đầu nào!'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="rounded-2xl border border-[#9E3545]/25 bg-[#9E3545]/8 px-5 py-3 text-sm font-medium text-[#9E3545]">
            {isEn
              ? 'This year’s draw has closed. You can still view your secret or party details below!'
              : 'Vòng bốc thăm năm nay đã khép lại. Bạn vẫn có thể xem lại bí mật hoặc thông tin buổi tiệc bên dưới nhé!'}
          </div>
        )}

        <button
          type="button"
          onClick={onGoRecover}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#6B5144]/30 bg-white/80 px-6 py-3.5 text-sm font-semibold text-[#6B5144] transition hover:border-[#9E3545]/45 hover:bg-white hover:text-[#9E3545] sm:w-auto"
        >
          <KeyRound className="h-4 w-4" />
          <span>{isEn ? 'I already drew before' : 'Tôi đã bốc thăm trước đó'}</span>
        </button>
      </div>

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={onGoCommunity}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5144] underline decoration-[#C7A66B]/60 underline-offset-4 transition hover:text-[#234D3C]"
        >
          <Users className="h-3.5 w-3.5" />
          <span>
            {isEn
              ? 'Visit our Christmas Community'
              : 'Ghé thăm Bảng thành viên Giáng sinh'}
          </span>
        </button>
      </div>
    </section>
  );
}
