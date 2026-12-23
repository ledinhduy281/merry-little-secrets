'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import type { PublicEventConfigDto } from '@/server/queries';

export type Locale = 'vi' | 'en';

const LANG_PREF_KEY = 'mls_lang_pref_v1';

interface LanguageContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'en',
  setLocale: () => undefined,
  toggleLocale: () => undefined,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_PREF_KEY);
      if (saved === 'en' || saved === 'vi') {
        setLocaleState(saved);
      }
    } catch {
      // Ignore restricted storage errors.
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.title =
      locale === 'en' ? 'Merry Little Secrets' : 'Ông Già Noel Bí Mật';
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(LANG_PREF_KEY, next);
    } catch {
      // Ignore restricted storage errors.
    }
  };

  const toggleLocale = () => {
    setLocale(locale === 'en' ? 'vi' : 'en');
  };

  return (
    <LanguageContext.Provider value={{ locale, setLocale, toggleLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageToggle() {
  const { locale, setLocale } = useLanguage();

  return (
    <div
      role="group"
      aria-label={locale === 'en' ? 'Switch language' : 'Chuyển đổi ngôn ngữ'}
      className="inline-flex items-center gap-0.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF]/92 p-0.5 shadow-[0_6px_18px_-8px_rgba(107,81,68,0.28)] backdrop-blur-md"
    >
      <Globe className="ml-2 mr-0.5 h-3.5 w-3.5 shrink-0 text-[#B08A45]" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
          locale === 'en'
            ? 'bg-[#234D3C] text-[#FAF6EF] shadow-xs'
            : 'text-[#6B5144] hover:text-[#234D3C]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLocale('vi')}
        aria-pressed={locale === 'vi'}
        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
          locale === 'vi'
            ? 'bg-[#234D3C] text-[#FAF6EF] shadow-xs'
            : 'text-[#6B5144] hover:text-[#234D3C]'
        }`}
      >
        VI
      </button>
    </div>
  );
}

export function resolveLocalizedEventCopy(
  event: PublicEventConfigDto,
  locale: Locale
) {
  const headlineLower = event.welcomeHeadline.trim().toLowerCase();
  const titleLower = event.siteTitle.trim().toLowerCase();
  const subtextTrim = event.welcomeSubtext.trim();

  if (locale === 'vi') {
    return {
      welcomeHeadline:
        headlineLower === 'merry christmas'
          ? 'Chúc Mừng Giáng Sinh'
          : event.welcomeHeadline,
      siteTitle:
        titleLower === 'merry little secrets'
          ? 'Ông Già Noel Bí Mật'
          : event.siteTitle,
      welcomeSubtext:
        subtextTrim === 'Who will you bring holiday joy to this Christmas?'
          ? 'Giáng sinh này, bạn sẽ mang niềm vui đến cho ai?'
          : event.welcomeSubtext,
      eventName:
        event.eventName === 'Winter Holiday Gift Exchange'
          ? 'Tiệc Giáng Sinh Ấm Áp'
          : event.eventName,
    };
  }

  return {
    welcomeHeadline:
      headlineLower === 'chúc mừng giáng sinh' || headlineLower === 'merry christmas'
        ? 'Merry Christmas'
        : event.welcomeHeadline,
    siteTitle:
      titleLower === 'ông già noel bí mật' || titleLower === 'merry little secrets'
        ? 'Merry Little Secrets'
        : event.siteTitle,
    welcomeSubtext:
      subtextTrim === 'Giáng sinh này, bạn sẽ mang niềm vui đến cho ai?'
        ? 'Who will you bring holiday joy to this Christmas?'
        : event.welcomeSubtext,
    eventName:
      event.eventName === 'Winter Holiday Gift Exchange'
        ? event.eventName
        : event.eventName,
  };
}

export function formatLocalizedDate(isoDate: string, locale: Locale): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  if (locale === 'en') {
    const dt = new Date(Number(year), Number(month) - 1, Number(day));
    if (!Number.isNaN(dt.getTime())) {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(dt);
    }
  }
  return `${day}/${month}/${year}`;
}

export function formatLocalizedVnd(amount: number, locale: Locale): string {
  if (locale === 'en') {
    return new Intl.NumberFormat('en-US').format(amount) + ' VND';
  }
  return new Intl.NumberFormat('vi-VN').format(amount) + ' VNĐ';
}
