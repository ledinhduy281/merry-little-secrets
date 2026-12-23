'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Search, X } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { matchesVietnameseSearch } from '@/lib/vietnamese';
import { useLanguage } from '@/lib/i18n';
import type { PublicParticipantDto } from '@/server/queries';

interface Scene02IdentitySelectProps {
  participants: PublicParticipantDto[];
  selectedId: string | null;
  onSelect: (participant: PublicParticipantDto | null) => void;
  onContinue: () => void;
  onBack: () => void;
  onGoRecover: () => void;
}

export function Scene02IdentitySelect({
  participants,
  selectedId,
  onSelect,
  onContinue,
  onBack,
  onGoRecover,
}: Scene02IdentitySelectProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectedParticipant = useMemo(
    () => participants.find((p) => p.id === selectedId) ?? null,
    [participants, selectedId]
  );

  const selectedIndex = useMemo(
    () => participants.findIndex((p) => p.id === selectedId),
    [participants, selectedId]
  );

  const filtered = useMemo(() => {
    return participants.filter((p) => matchesVietnameseSearch(p.fullName, query));
  }, [participants, query]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const chooseParticipant = (p: PublicParticipantDto) => {
    if (p.hasDrawn) return;
    onSelect(p);
    setQuery(p.fullName);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleClear = () => {
    setQuery('');
    onSelect(null);
    setIsOpen(true);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      setActiveIndex((prev) => {
        for (let offset = 1; offset <= filtered.length; offset++) {
          const next = (prev + offset) % Math.max(1, filtered.length);
          if (!filtered[next]?.hasDrawn) return next;
        }
        return -1;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      setActiveIndex((prev) => {
        for (let offset = 1; offset <= filtered.length; offset++) {
          const next = (prev - offset + filtered.length) % Math.max(1, filtered.length);
          if (!filtered[next]?.hasDrawn) return next;
        }
        return -1;
      });
    } else if (e.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && filtered[activeIndex] && !filtered[activeIndex].hasDrawn) {
        e.preventDefault();
        chooseParticipant(filtered[activeIndex]);
      } else if (selectedParticipant && !selectedParticipant.hasDrawn) {
        e.preventDefault();
        onContinue();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <section className="card-paper relative mx-auto w-full max-w-2xl rounded-[2rem] px-5 py-8 sm:px-10 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5144] transition hover:text-[#234D3C]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{isEn ? 'Back' : 'Quay lại'}</span>
      </button>

      <div className="text-center">
        <h2 className="font-editorial text-3xl font-semibold text-[#234D3C] sm:text-4xl">
          {isEn ? 'I am…' : 'Tôi là…'}
        </h2>
        <p className="mt-2 text-sm text-[#6B5144] sm:text-base">
          {isEn
            ? 'Pick your name to begin your Christmas journey.'
            : 'Chọn tên của bạn để bắt đầu hành trình Giáng sinh.'}
        </p>
      </div>

      {/* Accessible Searchable Combobox */}
      <div ref={containerRef} className="relative mx-auto mt-6 max-w-md">
        <label htmlFor="mls-name-combobox" className="sr-only">
          {isEn ? 'Search and pick your name' : 'Tìm và chọn tên của bạn'}
        </label>
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-4 h-4 w-4 text-[#6B5144]/70"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="mls-name-combobox"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-activedescendant={
              activeIndex >= 0 && filtered[activeIndex]
                ? `mls-opt-${filtered[activeIndex].id}`
                : undefined
            }
            value={query}
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            onChange={(e) => {
              const nextVal = e.target.value;
              setQuery(nextVal);
              setIsOpen(true);
              setActiveIndex(-1);
              if (selectedParticipant && nextVal !== selectedParticipant.fullName) {
                onSelect(null);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              isEn
                ? `Type your name, e.g., ${participants[0]?.fullName ?? 'Alice Chen'}`
                : `Nhập tên bạn, ví dụ: ${participants[0]?.fullName ?? 'Minh Anh'}`
            }
            className={`w-full rounded-2xl border border-[#C7A66B]/60 bg-white/95 py-3.5 pl-10 text-sm text-[#2B2420] placeholder:text-[#6B5144]/55 focus:border-[#234D3C] focus:outline-none focus:ring-2 focus:ring-[#234D3C]/20 sm:pl-11 sm:text-base ${
              query ? 'pr-20' : 'pr-11'
            }`}
            autoComplete="off"
          />
          <div className="absolute right-2 flex items-center gap-1">
            {query && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={isEn ? 'Clear search' : 'Xóa tên đang nhập'}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B5144] transition hover:bg-[#F3ECE0]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen((o) => !o)}
              aria-label={isOpen ? (isEn ? 'Close name list' : 'Đóng danh sách tên') : (isEn ? 'Open name list' : 'Mở danh sách tên')}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B5144] transition hover:bg-[#F3ECE0]"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {isOpen && (
          <ul
            id={listboxId}
            role="listbox"
            className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-[#C7A66B]/45 bg-[#FFFDF9] p-1.5 shadow-[0_18px_40px_-14px_rgba(107,81,68,0.28)]"
          >
            {filtered.length === 0 ? (
              <li className="px-4 py-5 text-center text-sm text-[#6B5144]">
                {isEn
                  ? 'No matching name found. Try typing without accents or just your first name!'
                  : 'Không tìm thấy tên phù hợp. Bạn thử gõ không dấu hoặc chỉ nhập tên riêng nhé!'}
              </li>
            ) : (
              filtered.map((p, idx) => {
                const isSelected = p.id === selectedId;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={p.id}
                    id={`mls-opt-${p.id}`}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={p.hasDrawn}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      chooseParticipant(p);
                    }}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition ${
                      p.hasDrawn
                        ? 'cursor-not-allowed text-[#6B5144]/55'
                        : isActive || isSelected
                        ? 'cursor-pointer bg-[#234D3C]/10 text-[#234D3C] font-semibold'
                        : 'cursor-pointer text-[#2B2420] hover:bg-[#F3ECE0]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{p.fullName}</span>
                      {isSelected && <Check className="h-4 w-4 text-[#234D3C]" />}
                    </span>
                    {p.hasDrawn && (
                      <span className="rounded-full bg-[#E8C7C8]/50 px-2.5 py-0.5 text-[11px] font-medium text-[#9E3545]">
                        {isEn ? 'Drawn' : 'Đã bốc thăm'}
                      </span>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      {/* Character Preview on Selection */}
      <div className="mt-7 min-h-[250px] flex flex-col items-center justify-center">
        {selectedParticipant ? (
          <div
            key={selectedParticipant.id}
            className="flex flex-col items-center text-center"
          >
            <CharacterSvg
              config={parseCharacterConfig(
                selectedParticipant.characterConfigJson,
                Math.max(0, selectedIndex)
              )}
              size={180}
              seedOffset={Math.max(0, selectedIndex)}
              playEntrance
              label={`Nhân vật của ${selectedParticipant.fullName}`}
            />
            <p className="font-handwritten mt-1 text-3xl font-bold text-[#9E3545]">
              {selectedParticipant.fullName}
            </p>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#6B5144]">
              {isEn ? (
                <>
                  Hello, <strong className="text-[#234D3C]">{selectedParticipant.fullName}</strong>! A little surprise is waiting ahead.
                </>
              ) : (
                <>
                  Xin chào, <strong className="text-[#234D3C]">{selectedParticipant.fullName}</strong>! Một điều bất ngờ đang chờ bạn phía trước.
                </>
              )}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#C7A66B]/45 bg-[#FAF6EF]/60 px-6 py-8 text-center text-sm text-[#6B5144]">
            {isEn
              ? 'Tap the search box above to choose your name from the roster.'
              : 'Hãy chạm vào ô tìm kiếm phía trên để chọn tên của bạn trong đại gia đình nhé.'}
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col items-center gap-3">
        <button
          type="button"
          disabled={!selectedParticipant || selectedParticipant.hasDrawn}
          onClick={onContinue}
          className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-full bg-[#234D3C] px-7 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.5)] transition hover:bg-[#31644F] disabled:cursor-not-allowed disabled:bg-[#6B5144]/30 disabled:shadow-none"
        >
          <span>{isEn ? 'Continue' : 'Tiếp tục'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onGoRecover}
          className="text-xs font-medium text-[#6B5144] underline decoration-[#C7A66B]/55 underline-offset-4 transition hover:text-[#9E3545]"
        >
          {isEn
            ? 'Already drew before? View my secret again'
            : 'Bạn đã bốc thăm trước đó? Xem lại bí mật của tôi'}
        </button>
      </div>
    </section>
  );
}
