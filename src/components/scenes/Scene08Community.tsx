'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, Gift, KeyRound, Palette, Sparkles } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { useLanguage } from '@/lib/i18n';
import type { CharacterConfig } from '@/components/characters/types';
import type { PublicParticipantDto } from '@/server/queries';
import { SelfAvatarStudioModal } from './SelfAvatarStudioModal';

interface Scene08CommunityProps {
  participants: PublicParticipantDto[];
  stats: { total: number; drawn: number };
  recognizedParticipantId?: string;
  onGoEventInfo: () => void;
  onGoMySecret: () => void;
  onSaveMyAvatar?: (config: CharacterConfig) => Promise<{ ok: boolean; error?: string }>;
}

export function Scene08Community({
  participants,
  stats,
  recognizedParticipantId,
  onGoEventInfo,
  onGoMySecret,
  onSaveMyAvatar,
}: Scene08CommunityProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [showAvatarStudio, setShowAvatarStudio] = useState(false);
  const pct = stats.total > 0 ? Math.round((stats.drawn / stats.total) * 100) : 0;

  const recognizedEntry = useMemo(() => {
    if (!recognizedParticipantId) return null;
    const idx = participants.findIndex((p) => p.id === recognizedParticipantId);
    if (idx < 0) return null;
    return { participant: participants[idx], index: idx };
  }, [participants, recognizedParticipantId]);

  return (
    <section className="mx-auto w-full max-w-5xl">
      <div className="card-paper rounded-[2rem] px-5 py-8 text-center sm:px-10 sm:py-10">
        <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-3.5 py-1 text-xs font-medium text-[#6B5144]">
          <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
          <span>{isEn ? 'Our Little Christmas Community' : 'Đại gia đình Giáng sinh nhỏ'}</span>
        </div>

        <h2 className="font-editorial text-3xl font-semibold text-[#234D3C] sm:text-4xl">
          {isEn ? 'Our Secret Santas' : 'Những ông già Noel bí mật'}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-[#6B5144] sm:text-base">
          {isEn
            ? 'Everyone is preparing a little surprise for someone special.'
            : 'Mỗi người đang chuẩn bị một điều bất ngờ dành cho một người khác.'}
        </p>

        {/* Live Progress */}
        <div className="mx-auto mt-5 max-w-md rounded-2xl border border-[#C7A66B]/30 bg-[#FAF6EF]/90 px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#6B5144] sm:text-sm">
            <span>
              <strong className="text-[#234D3C]">
                {stats.drawn}/{stats.total}
              </strong>{' '}
              {isEn ? 'members have drawn' : 'thành viên đã bốc thăm'}
            </span>
            <span className="text-[#9E3545]">{pct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8DFD1]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#234D3C] via-[#31644F] to-[#C7A66B] transition-all duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoMySecret}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2.5 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#31644F]"
          >
            <KeyRound className="h-4 w-4 text-[#E2C78E]" />
            <span>{isEn ? 'View my secret' : 'Xem lại bí mật của tôi'}</span>
          </button>

          {recognizedEntry && onSaveMyAvatar && (
            <button
              type="button"
              onClick={() => setShowAvatarStudio(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#9E3545] px-5 py-2.5 text-sm font-semibold text-[#FAF6EF] shadow-sm transition hover:bg-[#B5495A]"
            >
              <Palette className="h-4 w-4 text-[#E2C78E]" />
              <span>{isEn ? 'Customize & Download Avatar' : 'Tùy chỉnh & Tải ảnh đại diện'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onGoEventInfo}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white/85 px-5 py-2.5 text-sm font-semibold text-[#6B5144] transition hover:text-[#234D3C]"
          >
            <Calendar className="h-4 w-4" />
            <span>{isEn ? 'Party details' : 'Thông tin buổi tiệc'}</span>
          </button>
        </div>

        {/* Responsive Illustrated Gallery */}
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {participants.map((p, idx) => {
            const isSelf = p.id === recognizedParticipantId;
            return (
              <article
                key={p.id}
                className={`relative flex flex-col items-center rounded-3xl border px-3 py-4 transition ${
                  isSelf
                    ? 'border-[#9E3545]/55 bg-[#FFFDF9] ring-2 ring-[#9E3545]/15'
                    : p.hasDrawn
                    ? 'border-[#C7A66B]/45 bg-[#FFFDF9]/95'
                    : 'border-[#C7A66B]/25 bg-[#FAF6EF]/80'
                }`}
              >
                {isSelf && (
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-[#9E3545] px-2.5 py-0.5 text-[10px] font-bold text-[#FAF6EF]">
                    {isEn ? 'You' : 'Bạn'}
                  </span>
                )}
                {p.hasDrawn && !isSelf && (
                  <span
                    className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#E2C78E]/40 text-[#9E3545]"
                    title={isEn ? 'Drawn' : 'Đã bốc thăm'}
                  >
                    <Gift className="h-3.5 w-3.5" />
                  </span>
                )}

                <CharacterSvg
                  config={parseCharacterConfig(p.characterConfigJson, idx)}
                  size={108}
                  seedOffset={idx}
                  label={p.fullName}
                />

                <p className="font-handwritten mt-1 text-xl font-bold text-[#234D3C]">
                  {p.fullName}
                </p>

                <span
                  className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    p.hasDrawn
                      ? 'bg-[#234D3C]/10 text-[#234D3C]'
                      : 'bg-[#6B5144]/10 text-[#6B5144]'
                  }`}
                >
                  {p.hasDrawn ? (isEn ? 'Drawn' : 'Đã bốc thăm') : (isEn ? 'Pending' : 'Chưa bốc thăm')}
                </span>

                {isSelf && onSaveMyAvatar && (
                  <button
                    type="button"
                    onClick={() => setShowAvatarStudio(true)}
                    className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#9E3545]/35 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9E3545] transition hover:bg-[#9E3545] hover:text-white"
                  >
                    <Palette className="h-3 w-3" />
                    <span>{isEn ? 'Edit & Download' : 'Chỉnh & Tải ảnh'}</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {showAvatarStudio && recognizedEntry && onSaveMyAvatar && (
        <SelfAvatarStudioModal
          participant={recognizedEntry.participant}
          participantIndex={recognizedEntry.index}
          onClose={() => setShowAvatarStudio(false)}
          onSave={onSaveMyAvatar}
        />
      )}
    </section>
  );
}
