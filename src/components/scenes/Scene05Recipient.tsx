'use client';

import React from 'react';
import { ArrowRight, Lock, Sparkles } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { useLanguage } from '@/lib/i18n';
import type { PublicParticipantView } from '@/server/vault/assignments-vault';

interface Scene05RecipientProps {
  recipient: PublicParticipantView;
  recipientIndex: number;
  isReturningView?: boolean;
  onContinue: () => void;
  onGoCommunity?: () => void;
}

export function Scene05Recipient({
  recipient,
  recipientIndex,
  isReturningView = false,
  onContinue,
  onGoCommunity,
}: Scene05RecipientProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  return (
    <section className="card-paper relative mx-auto w-full max-w-xl rounded-[2rem] px-6 py-9 text-center sm:px-10 sm:py-12">
      <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-4 py-1 text-xs font-medium text-[#6B5144]">
        <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
        <span>
          {isEn ? 'Your Secret Santa Recipient' : 'Người bạn sẽ tặng quà'}
        </span>
      </div>

      <h2 className="font-editorial text-2xl font-semibold text-[#234D3C] sm:text-3xl">
        {isEn ? 'And your Secret Santa recipient is…' : 'Và người bạn sẽ tặng quà là…'}
      </h2>

      {/* Warm halo + Recipient character */}
      <div className="relative my-5 flex flex-col items-center">
        <div
          className="pointer-events-none absolute top-4 h-52 w-52 rounded-full opacity-60 blur-2xl"
          style={{
            background: 'radial-gradient(circle, rgba(226,199,142,0.55) 0%, transparent 70%)',
          }}
        />
        <CharacterSvg
          config={parseCharacterConfig(
            recipient.characterConfigJson,
            Math.max(0, recipientIndex)
          )}
          size={196}
          seedOffset={Math.max(0, recipientIndex)}
          playEntrance
          label={recipient.fullName}
        />
        <p className="font-handwritten mt-1 text-5xl font-bold text-[#9E3545] sm:text-6xl">
          {recipient.fullName}
        </p>
      </div>

      <div className="mx-auto max-w-md space-y-2 rounded-2xl border border-[#C7A66B]/35 bg-[#FAF6EF] px-5 py-4 text-sm leading-relaxed text-[#6B5144]">
        <p className="text-[#2B2420]">
          {isEn
            ? 'This Christmas, you get to bring a special little surprise to them.'
            : 'Giáng sinh năm nay, bạn sẽ là người mang đến một bất ngờ nhỏ cho người ấy.'}
        </p>
        <p className="inline-flex items-center justify-center gap-1.5 font-semibold text-[#9E3545]">
          <Lock className="h-3.5 w-3.5" />
          <span>
            {isEn ? 'Shhh… This is your little secret!' : 'Shhh… Đây là bí mật của riêng bạn!'}
          </span>
        </p>
      </div>

      <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-8 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.5)] transition hover:bg-[#31644F] sm:w-auto"
        >
          <span>
            {isReturningView
              ? isEn
                ? 'View gathering details'
                : 'Xem lịch hẹn Giáng sinh'
              : isEn
              ? 'Continue!'
              : 'Tiếp tục nào!'}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>

        {isReturningView && onGoCommunity && (
          <button
            type="button"
            onClick={onGoCommunity}
            className="inline-flex w-full items-center justify-center rounded-full border border-[#6B5144]/30 bg-white/80 px-6 py-3.5 text-sm font-semibold text-[#6B5144] transition hover:text-[#234D3C] sm:w-auto"
          >
            {isEn ? 'Community board' : 'Bảng thành viên'}
          </button>
        )}
      </div>
    </section>
  );
}
