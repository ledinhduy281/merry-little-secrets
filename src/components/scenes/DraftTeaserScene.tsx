'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { selectFeaturedHeroParticipants } from './featured-hero';
import { resolveLocalizedEventCopy, useLanguage } from '@/lib/i18n';
import type { PublicEventConfigDto, PublicParticipantDto } from '@/server/queries';

interface DraftTeaserSceneProps {
  event: PublicEventConfigDto;
  participants: PublicParticipantDto[];
}

export function DraftTeaserScene({ event, participants }: DraftTeaserSceneProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const copy = resolveLocalizedEventCopy(event, locale);
  const sampleChars = selectFeaturedHeroParticipants(participants);

  return (
    <section className="card-paper relative mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] px-6 py-10 text-center sm:px-12 sm:py-14">
      <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-4 py-1.5 text-xs font-medium tracking-wide text-[#6B5144]">
        <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
        <span>
          {isEn
            ? 'Christmas invitation opening soon'
            : 'Thiệp mời Giáng sinh sắp mở cửa'}
        </span>
      </div>

      <p className="font-editorial text-lg italic text-[#9E3545] sm:text-xl">
        {copy.welcomeHeadline}
      </p>
      <h1 className="font-editorial mt-1 text-3xl font-semibold tracking-tight text-[#234D3C] sm:text-5xl">
        {copy.siteTitle}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#6B5144] sm:text-base">
        {isEn
          ? `${participants.length} people · ${participants.length} gifts · ${participants.length} little secrets.`
          : `${participants.length} người · ${participants.length} món quà · ${participants.length} bí mật nhỏ.`}
      </p>

      {/* Cozy preview vignette of 3 animated characters */}
      <div className="my-7 flex items-end justify-center gap-0.5 sm:gap-3">
        {sampleChars.map((p, idx) => {
          const fallbackIdx = Math.max(
            0,
            participants.findIndex((item) => item.id === p.id),
          );
          return (
            <div
              key={p.id}
              className={idx === 1 ? 'z-10' : '-mx-2 opacity-95 sm:mx-0'}
            >
              <CharacterSvg
                config={parseCharacterConfig(p.characterConfigJson, fallbackIdx)}
                size={idx === 1 ? 152 : 124}
                className={
                  idx === 1
                    ? 'h-auto w-[116px] sm:w-[152px]'
                    : 'h-auto w-[92px] sm:w-[124px]'
                }
                seedOffset={idx + 1}
                playEntrance
              />
            </div>
          );
        })}
      </div>

      <div className="mx-auto max-w-md rounded-2xl border border-[#C7A66B]/30 bg-[#F3ECE0]/70 px-5 py-4 text-sm leading-relaxed text-[#2B2420]">
        <p className="font-medium text-[#234D3C]">
          {isEn
            ? 'Our little Christmas secrets are being wrapped…'
            : 'Những bí mật Giáng sinh đang được gói ghém…'}
        </p>
        <p className="mt-1 text-[#6B5144]">
          {isEn
            ? 'The organizer is putting the finishing touches on everything. Come back as soon as the gift box opens!'
            : 'Ban tổ chức đang hoàn tất những bước cuối cùng. Hẹn gặp lại bạn ngay khi hộp quà chính thức mở cửa nhé!'}
        </p>
      </div>
    </section>
  );
}
