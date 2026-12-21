'use client';

import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, KeyRound, Search, X } from 'lucide-react';
import { matchesVietnameseSearch } from '@/lib/vietnamese';
import { useLanguage } from '@/lib/i18n';
import type { PublicParticipantDto } from '@/server/queries';

interface RecoverySceneProps {
  participants: PublicParticipantDto[];
  onRecover: (participantId: string, recoveryCode: string) => Promise<{
    ok: boolean;
    error?: string;
  }>;
  onBack: () => void;
}

export function RecoveryScene({ participants, onRecover, onBack }: RecoverySceneProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const drawnParticipants = useMemo(
    () => participants.filter((p) => p.hasDrawn),
    [participants]
  );

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = useMemo(
    () => drawnParticipants.filter((p) => matchesVietnameseSearch(p.fullName, query)),
    [drawnParticipants, query]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) {
      setErrorMsg(
        isEn
          ? 'Please pick your name from the list first.'
          : 'Bạn hãy chọn tên của mình trong danh sách trước nhé.'
      );
      return;
    }
    if (!code.trim()) {
      setErrorMsg(
        isEn
          ? 'Please enter your secret code to unlock your match.'
          : 'Bạn hãy nhập mã bí mật để mở khóa kết quả nhé.'
      );
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    const res = await onRecover(selectedId, code);
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? (isEn ? 'Incorrect secret code.' : 'Mã bí mật chưa đúng.'));
    }
  };

  return (
    <section className="card-paper relative mx-auto w-full max-w-lg rounded-[2rem] px-6 py-8 sm:px-10 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5144] transition hover:text-[#234D3C]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{isEn ? 'Back' : 'Quay lại'}</span>
      </button>

      <div className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#234D3C]/10 text-[#234D3C]">
          <KeyRound className="h-6 w-6" />
        </div>
        <h2 className="font-editorial text-2xl font-semibold text-[#234D3C] sm:text-3xl">
          {isEn ? 'View my secret' : 'Xem lại bí mật của tôi'}
        </h2>
        <p className="mt-2 text-sm text-[#6B5144]">
          {isEn
            ? 'Select your name and enter your saved secret code to view your match again.'
            : 'Chọn tên của bạn và nhập mã bí mật đã lưu để xem lại người bạn sẽ tặng quà nhé.'}
        </p>
      </div>

      {drawnParticipants.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#C7A66B]/35 bg-[#FAF6EF] p-5 text-center text-sm text-[#6B5144]">
          {isEn ? (
            <>
              Nobody has completed their draw yet. Go back and tap <strong>Let&apos;s begin!</strong> to draw.
            </>
          ) : (
            <>
              Hiện chưa có thành viên nào hoàn tất bốc thăm. Nếu bạn chưa bốc, hãy quay lại và bấm <strong>Bắt đầu nào!</strong> nhé.
            </>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <label htmlFor="recover-name-input" className="block text-xs font-semibold text-[#2B2420]">
              {isEn ? 'Your name' : 'Tên của bạn'}
            </label>
            <div className="relative mt-1.5 flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6B5144]/70" />
              <input
                id="recover-name-input"
                type="text"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDropdownOpen(true);
                  setSelectedId(null);
                }}
                placeholder={isEn ? 'Search your name (already drawn)…' : 'Tìm tên của bạn (đã bốc thăm)…'}
                autoComplete="off"
                className="w-full rounded-2xl border border-[#C7A66B]/60 bg-white py-3 pl-10 pr-16 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSelectedId(null);
                      setDropdownOpen(true);
                    }}
                    aria-label={isEn ? 'Clear name' : 'Xóa tên'}
                    className="rounded-full p-1 text-[#6B5144] hover:bg-[#F3ECE0]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  aria-label={isEn ? 'Toggle list' : 'Mở danh sách'}
                  className="rounded-full p-1 text-[#6B5144] hover:bg-[#F3ECE0]"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>

            {dropdownOpen && (
              <ul className="absolute z-30 mt-1.5 max-h-52 w-full overflow-y-auto rounded-2xl border border-[#C7A66B]/45 bg-[#FFFDF9] p-1.5 shadow-lg">
                {filtered.length === 0 ? (
                  <li className="px-4 py-3 text-center text-xs text-[#6B5144]">
                    {isEn
                      ? 'No matching name found among drawn members.'
                      : 'Không tìm thấy tên phù hợp trong danh sách đã bốc thăm.'}
                  </li>
                ) : (
                  filtered.map((p) => (
                    <li
                      key={p.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSelectedId(p.id);
                        setQuery(p.fullName);
                        setDropdownOpen(false);
                      }}
                      className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2 text-sm ${
                        p.id === selectedId
                          ? 'bg-[#234D3C]/10 font-semibold text-[#234D3C]'
                          : 'text-[#2B2420] hover:bg-[#F3ECE0]'
                      }`}
                    >
                      <span>{p.fullName}</span>
                      {p.id === selectedId && <Check className="h-4 w-4 text-[#234D3C]" />}
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>

          <div>
            <label htmlFor="recover-code-input" className="block text-xs font-semibold text-[#2B2420]">
              {isEn ? 'Your secret code' : 'Mã bí mật của bạn'}
            </label>
            <input
              id="recover-code-input"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={isEn ? 'e.g., MERRY-7K2M-9X4P' : 'Ví dụ: MERRY-7K2M-9X4P'}
              className="mt-1.5 w-full rounded-2xl border border-[#C7A66B]/60 bg-white px-4 py-3 font-mono text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-xl bg-[#9E3545]/10 px-4 py-2.5 text-xs font-medium text-[#9E3545]">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#234D3C] px-7 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.5)] transition hover:bg-[#31644F] disabled:opacity-60"
          >
            {loading
              ? isEn
                ? 'Checking…'
                : 'Đang kiểm tra…'
              : isEn
              ? 'Unlock my secret'
              : 'Mở khóa bí mật'}
          </button>
        </form>
      )}
    </section>
  );
}
