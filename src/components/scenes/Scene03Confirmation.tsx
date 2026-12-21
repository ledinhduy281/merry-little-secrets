'use client';

import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { useLanguage } from '@/lib/i18n';
import type { PublicParticipantDto } from '@/server/queries';

interface Scene03ConfirmationProps {
  participant: PublicParticipantDto;
  participantIndex: number;
  loading: boolean;
  errorMsg: string | null;
  onConfirm: () => void;
  onWrongName: () => void;
  onGoRecover: () => void;
}

export function Scene03Confirmation({
  participant,
  participantIndex,
  loading,
  errorMsg,
  onConfirm,
  onWrongName,
  onGoRecover,
}: Scene03ConfirmationProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [checked, setChecked] = useState(false);

  return (
    <section className="card-paper relative mx-auto w-full max-w-xl rounded-[2rem] px-6 py-8 text-center sm:px-10 sm:py-10">
      <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-3.5 py-1 text-xs font-medium text-[#6B5144]">
        <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
        <span>{isEn ? 'Confirm before opening your gift' : 'Xác nhận trước khi mở quà'}</span>
      </div>

      <h2 className="font-editorial text-2xl font-semibold text-[#234D3C] sm:text-3xl">
        {isEn ? 'Are you sure you are…' : 'Bạn có chắc mình là…'}
      </h2>

      <div className="my-4 flex flex-col items-center">
        <CharacterSvg
          config={parseCharacterConfig(participant.characterConfigJson, Math.max(0, participantIndex))}
          size={172}
          seedOffset={Math.max(0, participantIndex)}
          playEntrance
          label={participant.fullName}
        />
        <p className="font-handwritten mt-1 text-4xl font-bold text-[#9E3545]">
          {participant.fullName}
        </p>
      </div>

      <div className="mx-auto max-w-md rounded-2xl border border-[#C7A66B]/35 bg-[#FAF6EF] px-5 py-4 text-sm leading-relaxed text-[#6B5144]">
        <p className="font-semibold text-[#234D3C]">
          {isEn ? 'Please double-check your name!' : 'Hãy kiểm tra thật kỹ tên của mình nhé!'}
        </p>
        <p className="mt-1">
          {isEn
            ? 'Each person gets one draw only. Once you open your gift, you cannot switch names or draw again.'
            : 'Mỗi người chỉ có một lượt bốc thăm. Sau khi mở quà, bạn sẽ không thể đổi tên hoặc bốc thăm lại.'}
        </p>
      </div>

      <label className="mx-auto mt-5 flex max-w-md cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#C7A66B]/40 bg-white/80 px-4 py-3 text-left text-sm font-medium text-[#2B2420] transition hover:border-[#234D3C]/50">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="h-5 w-5 rounded border-[#6B5144]/40 accent-[#234D3C]"
        />
        <span>{isEn ? 'I confirm this is my name.' : 'Tôi xác nhận đây là tên của mình.'}</span>
      </label>

      {errorMsg && (
        <div
          role="alert"
          className="mx-auto mt-4 flex max-w-md flex-col items-center gap-2 rounded-2xl border border-[#9E3545]/30 bg-[#9E3545]/10 px-4 py-3 text-sm text-[#9E3545]"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={onGoRecover}
            className="text-xs font-semibold underline underline-offset-4"
          >
            {isEn ? 'Go to View my secret' : 'Chuyển đến trang Xem lại bí mật của tôi'}
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          disabled={!checked || loading}
          onClick={onConfirm}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-7 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.5)] transition hover:bg-[#31644F] disabled:cursor-not-allowed disabled:bg-[#6B5144]/30 disabled:shadow-none sm:w-auto"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {loading
              ? isEn
                ? 'Checking…'
                : 'Đang kiểm tra…'
              : isEn
              ? "Yes, that's me!"
              : 'Đúng rồi, là tôi!'}
          </span>
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={onWrongName}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white/80 px-5 py-3.5 text-sm font-medium text-[#6B5144] transition hover:bg-white hover:text-[#9E3545] sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isEn ? 'Wait, wrong name' : 'Khoan đã, tôi chọn nhầm tên'}</span>
        </button>
      </div>
    </section>
  );
}
