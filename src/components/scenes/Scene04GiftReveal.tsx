'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Gift, Lock, Sparkles } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import { audioEngine } from '@/lib/audio-engine';
import { useLanguage } from '@/lib/i18n';
import type { PublicParticipantView } from '@/server/vault/assignments-vault';

interface Scene04GiftRevealProps {
  giver: PublicParticipantView;
  revealedRecipient: PublicParticipantView | null;
  recipientIndex: number;
  animationsEnabled: boolean;
  onClaimGift: () => Promise<PublicParticipantView | null>;
  onContinue: () => void;
}

type RevealStage = 'idle' | 'shaking' | 'untying' | 'opening' | 'glowing' | 'revealed';

const CONFETTI_SPECS = [
  { x: -110, y: -90, color: '#C7A66B', r: 15 },
  { x: -75, y: -125, color: '#9E3545', r: -35 },
  { x: -35, y: -110, color: '#234D3C', r: 45 },
  { x: 25, y: -120, color: '#E8C7C8', r: -20 },
  { x: 75, y: -105, color: '#C7A66B', r: 60 },
  { x: 115, y: -85, color: '#9E3545', r: -55 },
  { x: -95, y: -55, color: '#234D3C', r: 25 },
  { x: 95, y: -60, color: '#E2C78E', r: -40 },
];

export function Scene04GiftReveal({
  giver,
  revealedRecipient,
  recipientIndex,
  animationsEnabled,
  onClaimGift,
  onContinue,
}: Scene04GiftRevealProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [stage, setStage] = useState<RevealStage>(revealedRecipient ? 'revealed' : 'idle');
  const [isClaiming, setIsClaiming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenGift = async () => {
    if (isClaiming || stage !== 'idle') return;
    setErrorMsg(null);
    setIsClaiming(true);

    audioEngine.playGiftShake();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!animationsEnabled || prefersReduced) {
      const recipient = await onClaimGift();
      setIsClaiming(false);
      if (recipient) {
        audioEngine.playRevealChime();
        setStage('revealed');
      } else {
        setErrorMsg(
          isEn
            ? 'Could not open the gift right now. Please tap again!'
            : 'Chưa thể mở hộp quà lúc này. Bạn thử bấm lại giúp mình nhé!'
        );
      }
      return;
    }

    setStage('shaking');
    const claimPromise = onClaimGift();

    await new Promise((r) => setTimeout(r, 180));
    setStage('opening');

    const [recipient] = await Promise.all([
      claimPromise,
      new Promise((r) => setTimeout(r, 260)),
    ]);
    setIsClaiming(false);

    if (!recipient) {
      setStage('idle');
      setErrorMsg(
        isEn
          ? 'Could not open the gift right now. Please try again!'
          : 'Chưa thể mở hộp quà lúc này. Bạn thử lại giúp mình nhé!'
      );
      return;
    }

    audioEngine.playRevealChime();
    setStage('revealed');
  };

  return (
    <section className="card-paper relative mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] px-6 py-9 text-center sm:px-10 sm:py-12">
      <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-3.5 py-1 text-xs font-medium text-[#6B5144]">
        <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
        <span>{isEn ? `Specially for ${giver.fullName}` : `Dành riêng cho ${giver.fullName}`}</span>
      </div>

      <h2 className="font-editorial text-3xl font-semibold text-[#234D3C] sm:text-4xl">
        {stage === 'revealed'
          ? isEn
            ? 'Your Christmas secret is revealed!'
            : 'Bí mật Giáng sinh đã hé mở!'
          : isEn
          ? 'A little secret just for you…'
          : 'Một bí mật nhỏ dành riêng cho bạn…'}
      </h2>

      {stage !== 'revealed' && (
        <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#6B5144] sm:text-base">
          {isEn
            ? 'Are you ready to discover who you will bring joy to this Christmas?'
            : 'Bạn đã sẵn sàng khám phá người mình sẽ mang niềm vui đến trong dịp Giáng sinh này chưa?'}
        </p>
      )}

      {/* Interactive Gift Box -> Choreographed Reveal */}
      <div className="relative my-8 flex min-h-[290px] flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          {stage !== 'revealed' ? (
            <motion.div
              key="gift-box-stage"
              className="relative flex flex-col items-center"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
            >
              {/* Warm golden light beam emerging on opening/glowing */}
              {(stage === 'opening' || stage === 'glowing') && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 0.95, scale: 1.35 }}
                  className="pointer-events-none absolute -top-10 h-48 w-48 rounded-full blur-2xl"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(226,199,142,0.85) 0%, rgba(199,166,107,0.35) 45%, transparent 72%)',
                  }}
                />
              )}

              {/* Rising stars on glowing */}
              {stage === 'glowing' &&
                [-38, 0, 38].map((dx, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10, x: dx * 0.4 }}
                    animate={{ opacity: [0, 1, 0], y: -76, x: dx }}
                    transition={{ duration: 0.85, delay: i * 0.08 }}
                    className="pointer-events-none absolute top-4 text-[#C7A66B]"
                  >
                    <Sparkles className="h-5 w-5" />
                  </motion.div>
                ))}

              <motion.button
                type="button"
                onClick={handleOpenGift}
                disabled={isClaiming || stage !== 'idle'}
                aria-label="Mở hộp quà Secret Santa"
                animate={
                  stage === 'shaking'
                    ? { rotate: [0, -6, 6, -5, 5, 0], scale: [1, 1.04, 1.04, 1] }
                    : { rotate: 0, scale: 1 }
                }
                transition={{ duration: 0.18 }}
                className={`group relative cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234D3C] ${
                  stage === 'idle' ? 'mls-gift-idle' : ''
                }`}
              >
                <svg viewBox="0 0 220 210" className="h-52 w-52 sm:h-60 sm:w-60 drop-shadow-md">
                  <ellipse cx="110" cy="192" rx="70" ry="11" fill="#6B5144" fillOpacity="0.16" />

                  {/* Box base */}
                  <rect x="44" y="88" width="132" height="98" rx="12" fill="#9E3545" />
                  <rect x="44" y="88" width="132" height="16" fill="#772431" fillOpacity="0.28" />
                  {/* Vertical gold ribbon */}
                  <rect x="99" y="88" width="22" height="98" fill="#C7A66B" />
                  <rect x="108" y="88" width="4" height="98" fill="#E2C78E" />

                  {/* Animated Lid */}
                  <motion.g
                    animate={
                      stage === 'opening' || stage === 'glowing'
                        ? { y: -34, rotate: -14, x: -8 }
                        : { y: 0, rotate: 0, x: 0 }
                    }
                    transition={{ duration: 0.24, ease: 'easeOut' }}
                    style={{ originX: '44px', originY: '88px' }}
                  >
                    <rect x="34" y="64" width="152" height="30" rx="8" fill="#B5495E" />
                    <rect x="98" y="64" width="24" height="30" fill="#C7A66B" />
                    {/* Bow */}
                    <motion.g
                      animate={
                        stage === 'untying' || stage === 'opening' || stage === 'glowing'
                          ? { scaleX: 1.25, opacity: 0.25, y: -8 }
                          : { scaleX: 1, opacity: 1, y: 0 }
                      }
                      transition={{ duration: 0.35 }}
                    >
                      <path
                        d="M110 64 C90 42 64 46 72 62 C78 72 102 66 110 64 Z"
                        fill="#E2C78E"
                        stroke="#C7A66B"
                        strokeWidth="2"
                      />
                      <path
                        d="M110 64 C130 42 156 46 148 62 C142 72 118 66 110 64 Z"
                        fill="#E2C78E"
                        stroke="#C7A66B"
                        strokeWidth="2"
                      />
                      <circle cx="110" cy="63" r="7" fill="#C7A66B" />
                    </motion.g>
                  </motion.g>

                  {/* Sparkle accents */}
                  <path
                    d="M32 54 L35 61 L42 64 L35 67 L32 74 L29 67 L22 64 L29 61 Z"
                    fill="#C7A66B"
                  />
                  <path
                    d="M188 46 L190 52 L196 54 L190 56 L188 62 L186 56 L180 54 L186 52 Z"
                    fill="#C7A66B"
                  />
                </svg>
              </motion.button>
            </motion.div>
          ) : revealedRecipient ? (
            <motion.div
              key="revealed-card"
              initial={{ opacity: 0, y: 28, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center"
            >
              {/* Gentle celebratory confetti */}
              {animationsEnabled &&
                CONFETTI_SPECS.map((c, idx) => (
                  <motion.span
                    key={idx}
                    initial={{ opacity: 0, x: 0, y: 20, scale: 0.5 }}
                    animate={{
                      opacity: [0, 1, 0],
                      x: c.x,
                      y: c.y,
                      rotate: c.r,
                      scale: [0.6, 1.1, 0.8],
                    }}
                    transition={{ duration: 1.5, delay: idx * 0.04, ease: 'easeOut' }}
                    className="pointer-events-none absolute top-16 h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: c.color }}
                  />
                ))}

              <div className="flex flex-col items-center rounded-3xl border border-[#C7A66B]/45 bg-[#FAF6EF] px-7 py-6 shadow-sm">
                <CharacterSvg
                  config={parseCharacterConfig(
                    revealedRecipient.characterConfigJson,
                    Math.max(0, recipientIndex)
                  )}
                  size={172}
                  seedOffset={Math.max(0, recipientIndex)}
                  playEntrance
                  label={revealedRecipient.fullName}
                />
                <p className="mt-1 text-xs font-medium uppercase tracking-widest text-[#6B5144]">
                  {isEn ? 'And your Secret Santa recipient is…' : 'Và người bạn sẽ tặng quà là…'}
                </p>
                <p className="font-handwritten mt-1 text-4xl font-bold text-[#9E3545] sm:text-5xl">
                  {revealedRecipient.fullName}
                </p>
                <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#6B5144] sm:text-sm">
                  {isEn
                    ? 'This Christmas, you get to bring a special little surprise to them.'
                    : 'Giáng sinh năm nay, bạn sẽ là người mang đến một bất ngờ nhỏ cho người ấy.'}
                </p>
                <p className="mt-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#9E3545]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    {isEn ? 'Shhh… This is your little secret!' : 'Shhh… Đây là bí mật của riêng bạn!'}
                  </span>
                </p>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {errorMsg && (
        <p role="alert" className="mb-4 text-sm font-medium text-[#9E3545]">
          {errorMsg}
        </p>
      )}

      {stage === 'idle' ? (
        <button
          type="button"
          onClick={handleOpenGift}
          disabled={isClaiming}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#9E3545] px-8 py-4 text-base font-semibold text-[#FAF6EF] shadow-[0_14px_26px_-10px_rgba(158,53,69,0.55)] transition hover:-translate-y-0.5 hover:bg-[#B5495A] active:translate-y-0"
        >
          <Gift className="h-5 w-5 text-[#E2C78E]" />
          <span>{isEn ? 'Open gift!' : 'Mở quà thôi!'}</span>
        </button>
      ) : stage === 'revealed' ? (
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#234D3C] px-8 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.5)] transition hover:bg-[#31644F]"
        >
          <span>{isEn ? 'View Christmas invitation' : 'Xem thiệp mời Giáng sinh'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      ) : (
        <p className="text-sm font-medium text-[#6B5144]">
          {isEn ? 'Opening your Christmas gift…' : 'Đang mở hộp quà Giáng sinh…'}
        </p>
      )}
    </section>
  );
}
