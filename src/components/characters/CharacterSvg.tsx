'use client';

import React, { useMemo } from 'react';
import type {
  BackdropTint,
  CharacterConfig,
  HairColor,
  OutfitColor,
  PantsColor,
  SkinTone,
} from './types';
import { resolveEyeStyle, resolveMouthStyle } from './options';

const SKIN_COLORS: Record<SkinTone, { base: string; shadow: string; blush: string }> = {
  ivory: { base: '#FCE5D8', shadow: '#EBC6B4', blush: '#F4B0AA' },
  warmBeige: { base: '#F4CEB3', shadow: '#DFB08F', blush: '#EB9F99' },
  honey: { base: '#E4B48C', shadow: '#C9936A', blush: '#DF8E86' },
  caramel: { base: '#C78E65', shadow: '#A86F48', blush: '#C9766C' },
  espresso: { base: '#8C583B', shadow: '#6E4129', blush: '#9D5B52' },
};

const HAIR_COLORS: Record<HairColor, { main: string; highlight: string }> = {
  jetBlack: { main: '#252124', highlight: '#3F393D' },
  espressoBrown: { main: '#4A3127', highlight: '#69473A' },
  chestnut: { main: '#7B4631', highlight: '#9B5D44' },
  caramelBlonde: { main: '#C48F4E', highlight: '#DDB072' },
  bleachedBlonde: { main: '#E9C967', highlight: '#F6DF92' },
  auburn: { main: '#8E3E2E', highlight: '#B35542' },
  ashBrown: { main: '#6E635B', highlight: '#8C7E75' },
  silverMist: { main: '#B7B5B3', highlight: '#D6D4D2' },
};

const OUTFIT_COLORS: Record<OutfitColor, { main: string; dark: string; light: string }> = {
  forestGreen: { main: '#234D3C', dark: '#18362A', light: '#356B55' },
  burgundy: { main: '#9E3545', dark: '#772431', light: '#BC4D5E' },
  warmIvory: { main: '#EFE7DA', dark: '#D6CAB8', light: '#FAF6EF' },
  crispWhite: { main: '#FFFFFF', dark: '#CBD5E1', light: '#FFFFFF' },
  champagneGold: { main: '#C7A66B', dark: '#A5854D', light: '#DEC28E' },
  dustyRose: { main: '#DFB0B2', dark: '#C48E91', light: '#EED0D2' },
  softPink: { main: '#EEA7B8', dark: '#D28196', light: '#F6C6D2' },
  sunnyYellow: { main: '#E6B83A', dark: '#C49622', light: '#F2CF6B' },
  denimBlue: { main: '#3D6794', dark: '#29496B', light: '#5884B3' },
  skyBlue: { main: '#5E8FB8', dark: '#426F94', light: '#7FAAD0' },
  warmBrown: { main: '#6B5144', dark: '#4E3A30', light: '#8A6B5C' },
  slatePine: { main: '#385758', dark: '#273E3F', light: '#4F7475' },
  oatmeal: { main: '#D8CCBA', dark: '#BCB09D', light: '#EAE1D2' },
  jetBlack: { main: '#1B1E26', dark: '#101218', light: '#2E3340' },
};

const BACKDROP_COLORS: Record<BackdropTint, { fill: string; ring: string }> = {
  cream: { fill: '#F5EDE0', ring: '#C7A66B' },
  sage: { fill: '#E4ECE6', ring: '#234D3C' },
  rose: { fill: '#F5E3E4', ring: '#9E3545' },
  gold: { fill: '#F7EEDB', ring: '#C7A66B' },
  cocoa: { fill: '#EFE6DE', ring: '#6B5144' },
  pine: { fill: '#E1EAE5', ring: '#31644F' },
};

const PANTS_COLORS: Record<PantsColor, { fill: string; stroke: string }> = {
  charcoal: { fill: '#3C3430', stroke: 'none' },
  beige: { fill: '#D6C3A5', stroke: '#B39B79' },
  denimBlue: { fill: '#3B5F8A', stroke: '#284566' },
  navy: { fill: '#263449', stroke: 'none' },
  olive: { fill: '#4C5B44', stroke: 'none' },
  warmBrown: { fill: '#6B5144', stroke: 'none' },
  cream: { fill: '#EFE7DA', stroke: '#C9BDA9' },
};

interface CharacterSvgProps {
  config: CharacterConfig;
  className?: string;
  size?: number;
  playEntrance?: boolean;
  seedOffset?: number;
  label?: string;
  svgRef?: React.Ref<SVGSVGElement>;
}

export function CharacterSvg({
  config,
  className = '',
  size = 180,
  playEntrance = false,
  seedOffset = 0,
  label,
  svgRef,
}: CharacterSvgProps) {
  const skin = SKIN_COLORS[config.skinTone] ?? SKIN_COLORS.ivory;
  const hair = HAIR_COLORS[config.hairColor] ?? HAIR_COLORS.jetBlack;
  const primary = OUTFIT_COLORS[config.outfitPrimary] ?? OUTFIT_COLORS.forestGreen;
  const accent = OUTFIT_COLORS[config.outfitAccent] ?? OUTFIT_COLORS.champagneGold;
  const backdrop = BACKDROP_COLORS[config.backdropTint] ?? BACKDROP_COLORS.cream;

  const isMuscular = config.bodyBuild === 'muscular';
  const isFeminine = config.genderStyle === 'feminine';
  const isMasculine = config.genderStyle === 'masculine';
  const eyeStyle = resolveEyeStyle(config);
  const mouthStyle = resolveMouthStyle(config);
  const backdropPattern = config.backdropPattern ?? 'sparkles';
  const isCrispWhite = config.outfitPrimary === 'crispWhite';
  const pants = PANTS_COLORS[config.pantsColor ?? 'charcoal'] ?? PANTS_COLORS.charcoal;
  const armWidth = isMuscular ? 25 : 20;

  const styleVars = useMemo(
    () =>
      ({
        '--char-delay': `${((seedOffset * 0.43) % 2.4).toFixed(2)}s`,
      }) as React.CSSProperties,
    [seedOffset]
  );

  const entranceClass = playEntrance
    ? config.entranceMotion === 'cozy-peek'
      ? 'mls-enter-peek'
      : 'mls-enter-hop'
    : '';

  const headAnimClass = config.idleMotion === 'head-tilt' ? 'mls-char-head-tilt' : '';

  const postureShiftX =
    config.posture === 'cozyLean' ? 2 : config.posture === 'presenting' ? -2 : 0;

  const hasCustomRightProp =
    config.accessory === 'cocoaMug' ||
    config.accessory === 'giftBox' ||
    config.accessory === 'openBook' ||
    config.accessory === 'candyCane' ||
    config.accessory === 'pineBranch' ||
    config.accessory === 'lantern' ||
    config.accessory === 'fishingRod' ||
    config.accessory === 'germanFlag' ||
    config.accessory === 'badmintonRacket' ||
    config.accessory === 'matchaLatte' ||
    config.accessory === 'paintPalette' ||
    config.accessory === 'chineseCalligraphy' ||
    config.accessory === 'microphone' ||
    config.accessory === 'carryBackpack' ||
    config.accessory === 'chageeTea' ||
    config.accessory === 'bingsuBowl' ||
    config.accessory === 'gameController' ||
    config.accessory === 'dumbbell' ||
    config.accessory === 'duckSwimRing';

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 240 280"
      width={size}
      height={Math.round((size * 280) / 240)}
      className={`${entranceClass} ${className}`}
      style={styleVars}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* Soft organic backdrop arch / medallion */}
      <circle cx="120" cy="148" r="96" fill={backdrop.fill} />
      <circle
        cx="120"
        cy="148"
        r="92"
        fill="none"
        stroke={backdrop.ring}
        strokeOpacity="0.22"
        strokeWidth="1.5"
        strokeDasharray="4 6"
      />
      {/* Backdrop accents */}
      {backdropPattern === 'sparkles' && (
        <g>
          <path
            d="M42 74 L45 81 L52 84 L45 87 L42 94 L39 87 L32 84 L39 81 Z"
            fill="#C7A66B"
            fillOpacity="0.55"
          />
          <circle cx="196" cy="86" r="3" fill="#9E3545" fillOpacity="0.35" />
          <circle cx="52" cy="196" r="2.5" fill="#234D3C" fillOpacity="0.28" />
        </g>
      )}
      {backdropPattern === 'snowflakes' && (
        <g stroke="#6D97AE" strokeOpacity="0.72" strokeWidth="1.6" strokeLinecap="round">
          {[
            { x: 44, y: 86, s: 1 },
            { x: 194, y: 92, s: 0.88 },
            { x: 48, y: 192, s: 0.82 },
            { x: 190, y: 186, s: 0.94 },
          ].map((fl, i) => (
            <g key={i} transform={`translate(${fl.x}, ${fl.y}) scale(${fl.s})`}>
              <line x1="0" y1="-7" x2="0" y2="7" />
              <line x1="-6" y1="-3.5" x2="6" y2="3.5" />
              <line x1="-6" y1="3.5" x2="6" y2="-3.5" />
              <circle cx="0" cy="0" r="1.8" fill="#FAF6EF" stroke="none" />
            </g>
          ))}
        </g>
      )}
      {backdropPattern === 'hearts' && (
        <g>
          {[
            { x: 44, y: 86, s: 0.9, c: '#9E3545', o: 0.65 },
            { x: 194, y: 92, s: 0.78, c: '#DFB0B2', o: 0.85 },
            { x: 50, y: 194, s: 0.74, c: '#DFB0B2', o: 0.85 },
            { x: 190, y: 186, s: 0.85, c: '#9E3545', o: 0.58 },
          ].map((ht, i) => (
            <path
              key={i}
              d="M0 4.5 C-5.5 0 -8 -4.5 -4.2 -7.2 C-1.8 -8.8 0 -6.4 0 -5 C0 -6.4 1.8 -8.8 4.2 -7.2 C8 -4.5 5.5 0 0 4.5 Z"
              transform={`translate(${ht.x}, ${ht.y}) scale(${ht.s})`}
              fill={ht.c}
              fillOpacity={ht.o}
            />
          ))}
        </g>
      )}
      {backdropPattern === 'holly' && (
        <g>
          {[
            { x: 46, y: 84, r: -16 },
            { x: 190, y: 190, r: 22 },
          ].map((hl, i) => (
            <g key={i} transform={`translate(${hl.x}, ${hl.y}) rotate(${hl.r})`}>
              <path d="M0 0 C-7 -9 -14 -4 -9 4 Z" fill="#234D3C" fillOpacity="0.82" />
              <path d="M0 0 C8 -8 14 -2 8 5 Z" fill="#31644F" fillOpacity="0.82" />
              <circle cx="-1.5" cy="1.5" r="2.2" fill="#9E3545" />
              <circle cx="2" cy="2" r="2" fill="#9E3545" />
              <circle cx="0" cy="-1.5" r="2" fill="#B5495A" />
            </g>
          ))}
        </g>
      )}
      {backdropPattern === 'stars' && (
        <g fill="#C7A66B">
          <path d="M44 74 L46.5 80.5 L53 83 L46.5 85.5 L44 92 L41.5 85.5 L35 83 L41.5 80.5 Z" fillOpacity="0.72" />
          <path d="M194 82 L196 87 L201 89 L196 91 L194 96 L192 91 L187 89 L192 87 Z" fillOpacity="0.65" />
          <path d="M49 184 L51 189 L56 191 L51 193 L49 198 L47 193 L42 191 L47 189 Z" fillOpacity="0.58" />
          <circle cx="192" cy="184" r="2.8" fillOpacity="0.6" />
          <circle cx="56" cy="108" r="2" fillOpacity="0.5" />
          <circle cx="182" cy="112" r="1.8" fillOpacity="0.5" />
        </g>
      )}

      {/* Ground shadow */}
      <ellipse cx="120" cy="252" rx="60" ry="9" fill="#6B5144" fillOpacity="0.12" />

      {/* Main animated body */}
      <g
        className={config.idleMotion === 'hat-tip' ? 'mls-char-bounce' : 'mls-char-breathe'}
        transform={`translate(${postureShiftX}, 0)`}
      >
        {/* Back hair layer for long / male-long / twin / ponytail / bob */}
        {config.hairStyle === 'longStraight' && (
          <path
            d="M84 86 C73 114 70 162 76 196 C92 202 148 202 164 196 C170 162 167 114 156 86 Z"
            fill={hair.main}
          />
        )}
        {config.hairStyle === 'longMale' && (
          <g fill={hair.main}>
            {/* Tapered shoulder-length layered back hair */}
            <path d="M86 80 C77 102 79 132 87 148 L98 142 L142 142 L153 148 C161 132 163 102 154 80 Z" />
            {/* Masculine layered tips framing the neck */}
            <path d="M83 112 L79 144 L94 138 Z" />
            <path d="M157 112 L161 144 L146 138 Z" />
          </g>
        )}
        {config.hairStyle === 'wavyBob' && (
          <path
            d="M82 88 C70 108 72 138 80 148 C96 154 144 154 160 148 C168 138 170 108 158 88 Z"
            fill={hair.main}
          />
        )}
        {config.hairStyle === 'shoulderSweep' && (
          <path
            d="M84 92 C72 118 76 156 90 166 L154 164 C166 148 168 116 154 90 Z"
            fill={hair.main}
          />
        )}
        {config.hairStyle === 'braidedTwin' && (
          <g fill={hair.main}>
            <circle cx="84" cy="134" r="9" />
            <circle cx="82" cy="148" r="8" />
            <circle cx="81" cy="162" r="7" />
            <circle cx="156" cy="134" r="9" />
            <circle cx="158" cy="148" r="8" />
            <circle cx="159" cy="162" r="7" />
            <circle cx="81" cy="171" r="3.5" fill={accent.main} />
            <circle cx="159" cy="171" r="3.5" fill={accent.main} />
          </g>
        )}
        {config.hairStyle === 'lowPonytail' && (
          <path
            d="M148 106 C172 114 176 152 162 174 C150 164 146 140 144 122 Z"
            fill={hair.main}
          />
        )}

        {/* Legs / lower winter silhouette */}
        <path d="M95 216 L90 250 L108 250 L114 216 Z" fill={pants.fill} stroke={pants.stroke} strokeWidth="1.2" />
        <path d="M126 216 L132 250 L150 250 L145 216 Z" fill={pants.fill} stroke={pants.stroke} strokeWidth="1.2" />
        {/* Sporty twin white athletic side stripes for long track pants */}
        {(config.outfitStyle === 'haoriTracksuit' || config.outfitStyle === 'leetcodeJacket') && (
          <g stroke="#FAF6EF" strokeLinecap="round" opacity="0.92">
            <line x1="97" y1="218" x2="92.3" y2="249" strokeWidth="1.6" />
            <line x1="100.3" y1="218" x2="95.7" y2="249" strokeWidth="1.2" />
            <line x1="143" y1="218" x2="147.7" y2="249" strokeWidth="1.6" />
            <line x1="139.7" y1="218" x2="144.3" y2="249" strokeWidth="1.2" />
          </g>
        )}
        {/* Footwear: 8 distinct styles */}
        {config.footwear === 'missingOneSlipper' ? (
          <g>
            {/* Left foot: sporty gym slide sandal */}
            <path
              d="M85 246 C86 240 97 239 109 243 L109 247 L85 247 Z"
              fill={skin.base}
              stroke={skin.shadow}
              strokeWidth="1"
            />
            <rect x="82" y="246" width="29" height="6" rx="2.8" fill="#1E293B" />
            <rect
              x="91"
              y="240"
              width="12"
              height="6.5"
              rx="2.5"
              fill="#2563EB"
              stroke="#1E293B"
              strokeWidth="1"
            />
            <line x1="94" y1="240.5" x2="94" y2="246" stroke="#FAF6EF" strokeWidth="1.2" />
            <line x1="99" y1="240.5" x2="99" y2="246" stroke="#FAF6EF" strokeWidth="1.2" />

            {/* Right foot: barefoot — lost 1 slipper! */}
            <path
              d="M131 243 C139 241 149 242 154 246 C156.5 248 156 252 152 252 L131 252 Z"
              fill={skin.base}
              stroke={skin.shadow}
              strokeWidth="1.2"
            />
            <circle cx="154.5" cy="249.5" r="2.1" fill={skin.base} stroke={skin.shadow} strokeWidth="0.9" />
            <circle cx="151.5" cy="247.8" r="1.8" fill={skin.base} stroke={skin.shadow} strokeWidth="0.9" />
            <text x="160" y="247" fontSize="12" fontWeight="bold" fill="#9E3545">
              ?
            </text>
          </g>
        ) : config.footwear === 'gymSlides' ? (
          <g>
            {/* Matching pair of sporty blue-striped gym slide sandals */}
            <path
              d="M85 246 C86 240 97 239 109 243 L109 247 L85 247 Z"
              fill={skin.base}
              stroke={skin.shadow}
              strokeWidth="1"
            />
            <rect x="82" y="246" width="29" height="6" rx="2.8" fill="#1E293B" />
            <rect x="91" y="240" width="12" height="6.5" rx="2.5" fill="#2563EB" stroke="#1E293B" strokeWidth="1" />
            <line x1="94" y1="240.5" x2="94" y2="246" stroke="#FAF6EF" strokeWidth="1.2" />
            <line x1="99" y1="240.5" x2="99" y2="246" stroke="#FAF6EF" strokeWidth="1.2" />

            <path
              d="M131 243 C143 239 154 240 155 246 L155 247 L131 247 Z"
              fill={skin.base}
              stroke={skin.shadow}
              strokeWidth="1"
            />
            <rect x="129" y="246" width="29" height="6" rx="2.8" fill="#1E293B" />
            <rect x="137" y="240" width="12" height="6.5" rx="2.5" fill="#2563EB" stroke="#1E293B" strokeWidth="1" />
            <line x1="141" y1="240.5" x2="141" y2="246" stroke="#FAF6EF" strokeWidth="1.2" />
            <line x1="146" y1="240.5" x2="146" y2="246" stroke="#FAF6EF" strokeWidth="1.2" />
          </g>
        ) : config.footwear === 'whiteSneakers' ? (
          <g>
            {/* Crisp white minimalist sneakers with green heel tab & thick sole */}
            <path d="M84 247 C84 240 96 239 109 242 L110 249 L83 249 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
            <path d="M103 241 L110 242 L110 248 L104 248 Z" fill="#234D3C" />
            <rect x="82" y="248" width="29" height="4.5" rx="2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.8" />
            <line x1="92" y1="242" x2="95" y2="245" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="96" y1="241.5" x2="99" y2="244.5" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />

            <path d="M131 242 C144 239 156 240 156 247 L157 249 L130 249 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
            <path d="M130 242 L137 241 L136 248 L130 248 Z" fill="#234D3C" />
            <rect x="129" y="248" width="29" height="4.5" rx="2" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="0.8" />
            <line x1="145" y1="245" x2="148" y2="242" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="141" y1="244.5" x2="144" y2="241.5" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        ) : config.footwear === 'sportSneakers' ? (
          <g>
            {/* Navy & champagne-gold sport sneakers with crisp chunky white sole */}
            <path d="M84 247 C84 239 97 238 110 241 L110 248 L83 248 Z" fill="#1E3A5F" stroke="#0F172A" strokeWidth="1.1" />
            <path d="M89 246 L104 242" stroke="#C7A66B" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="82" y="247.5" width="29" height="4.8" rx="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
            <line x1="92" y1="241.5" x2="95" y2="244" stroke="#FAF6EF" strokeWidth="1.2" strokeLinecap="round" />

            <path d="M130 241 C143 238 156 239 156 247 L157 248 L130 248 Z" fill="#1E3A5F" stroke="#0F172A" strokeWidth="1.1" />
            <path d="M136 242 L151 246" stroke="#C7A66B" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="129" y="247.5" width="29" height="4.8" rx="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
            <line x1="145" y1="244" x2="148" y2="241.5" stroke="#FAF6EF" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        ) : config.footwear === 'loafers' ? (
          <g>
            {/* Sleek dark espresso dress loafers with gold penny bar */}
            <path d="M83 247 C84 241 96 241 110 244 L110 252 L82 252 Z" fill="#292320" />
            <rect x="93" y="242.5" width="9" height="2.4" rx="1" fill="#C7A66B" />
            <line x1="82" y1="250.5" x2="110" y2="250.5" stroke="#141110" strokeWidth="1.8" />

            <path d="M130 244 C144 241 156 241 157 247 L158 252 L130 252 Z" fill="#292320" />
            <rect x="138" y="242.5" width="9" height="2.4" rx="1" fill="#C7A66B" />
            <line x1="130" y1="250.5" x2="158" y2="250.5" stroke="#141110" strokeWidth="1.8" />
          </g>
        ) : config.footwear === 'maryJanes' ? (
          <g>
            {/* Cute cream socks peeking + burgundy Mary Jane flats with instep strap */}
            <rect x="92" y="238" width="16" height="6" rx="2" fill="#FAF6EF" stroke="#E2D9CB" strokeWidth="0.9" />
            <path d="M84 247 C84 242 96 242 109 244 L110 252 L83 252 Z" fill="#6B2D38" />
            <line x1="94" y1="242.5" x2="96" y2="247" stroke="#4E1F28" strokeWidth="2.2" strokeLinecap="round" />

            <rect x="132" y="238" width="16" height="6" rx="2" fill="#FAF6EF" stroke="#E2D9CB" strokeWidth="0.9" />
            <path d="M131 244 C144 242 156 242 156 247 L157 252 L130 252 Z" fill="#6B2D38" />
            <line x1="146" y1="242.5" x2="144" y2="247" stroke="#4E1F28" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        ) : config.footwear === 'sandals' ? (
          <g>
            {/* Left sporty strappy sandal with visible bare foot */}
            <path
              d="M84 247 C85 240 97 239 109 243 L110 248 L83 248 Z"
              fill={skin.base}
              stroke={skin.shadow}
              strokeWidth="1"
            />
            <rect x="81" y="247" width="31" height="5.5" rx="2.6" fill="#1E293B" />
            <line x1="82" y1="250.5" x2="111" y2="250.5" stroke="#475569" strokeWidth="1" />
            {/* Ankle & crisscross straps */}
            <path d="M104 240 L109 247" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M91 241 L97 247" stroke="#334155" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M98 241 L88 247" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="94.5" cy="244" r="1.2" fill="#CBD5E1" />
            <circle cx="106.5" cy="243.5" r="1.1" fill="#CBD5E1" />

            {/* Right sporty strappy sandal with visible bare foot */}
            <path
              d="M131 243 C143 239 155 240 156 247 L157 248 L130 248 Z"
              fill={skin.base}
              stroke={skin.shadow}
              strokeWidth="1"
            />
            <rect x="128" y="247" width="31" height="5.5" rx="2.6" fill="#1E293B" />
            <line x1="129" y1="250.5" x2="158" y2="250.5" stroke="#475569" strokeWidth="1" />
            <path d="M136 240 L131 247" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M149 241 L143 247" stroke="#334155" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M142 241 L152 247" stroke="#1E293B" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="145.5" cy="244" r="1.2" fill="#CBD5E1" />
            <circle cx="133.5" cy="243.5" r="1.1" fill="#CBD5E1" />
          </g>
        ) : (
          <g>
            {/* Cozy winter boots with subtle darker sole */}
            <path d="M84 246 C84 241 96 240 109 243 L110 252 L83 252 Z" fill="#5A3E32" />
            <line x1="83" y1="250.5" x2="110" y2="250.5" stroke="#3D2920" strokeWidth="1.8" />
            <path d="M131 243 C144 240 156 241 156 246 L157 252 L130 252 Z" fill="#5A3E32" />
            <line x1="130" y1="250.5" x2="157" y2="250.5" stroke="#3D2920" strokeWidth="1.8" />
          </g>
        )}

        {/* Rubber duck swim ring — back rim & upturned tail behind torso/waist */}
        {config.accessory === 'duckSwimRing' && (
          <g>
            <ellipse
              cx="120"
              cy="204"
              rx="64"
              ry="15"
              fill="#EAB308"
              stroke="#B45309"
              strokeWidth="1.6"
            />
            <path
              d="M178 199 C188 192 195 186 198 189 C199 193 194 203 182 208 Z"
              fill="#FACC15"
              stroke="#B45309"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Left Arm */}
        <g
          className={
            config.idleMotion === 'wave'
              ? 'mls-char-wave'
              : config.idleMotion === 'hug-gift'
              ? 'mls-char-hug'
              : ''
          }
        >
          {config.idleMotion === 'wave' && config.accessory !== 'paintPalette' ? (
            <>
              <path
                d={isMuscular ? 'M70 140 C50 126 42 102 52 80' : 'M78 142 C60 130 50 106 58 84'}
                fill="none"
                stroke={primary.main}
                strokeWidth={armWidth}
                strokeLinecap="round"
              />
              <circle cx={isMuscular ? 52 : 58} cy={isMuscular ? 78 : 82} r="9" fill={skin.base} />
              <circle cx={isMuscular ? 50 : 56} cy={isMuscular ? 88 : 92} r="10.5" fill={accent.main} />
            </>
          ) : (
            <>
              {isCrispWhite && (
                <path
                  d={isMuscular ? 'M70 140 C54 160 56 184 72 196' : 'M80 142 C65 162 66 184 78 196'}
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth={armWidth + 2}
                  strokeLinecap="round"
                />
              )}
              <path
                d={isMuscular ? 'M70 140 C54 160 56 184 72 196' : 'M80 142 C65 162 66 184 78 196'}
                fill="none"
                stroke={primary.main}
                strokeWidth={armWidth}
                strokeLinecap="round"
              />
              <circle cx={isMuscular ? 73 : 79} cy="198" r="8.5" fill={skin.base} />
            </>
          )}
        </g>

        {/* Torso / Outfit Base (wider muscular silhouette for Thành Đạt) */}
        {isMuscular ? (
          <path
            d="M65 135 C68 120 90 116 120 116 C150 116 172 120 175 135 L166 220 C145 226 95 226 74 220 Z"
            fill={primary.main}
          />
        ) : (
          <path
            d="M76 136 C78 124 94 120 120 120 C146 120 162 124 164 136 L168 220 C146 226 94 226 72 220 Z"
            fill={primary.main}
            stroke={isCrispWhite ? '#CBD5E1' : 'none'}
            strokeWidth={isCrispWhite ? '1.5' : undefined}
          />
        )}

        {/* Muscular chest definition */}
        {isMuscular && (
          <g stroke={primary.dark} strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.55">
            <path d="M88 158 Q103 166 117 156" />
            <path d="M123 156 Q137 166 152 158" />
          </g>
        )}

        {/* Outfit style details */}
        {config.outfitStyle === 'cableKnit' && (
          <g stroke={primary.light} strokeWidth="2.5" fill="none" strokeLinecap="round">
            <path d="M104 136 C100 154 108 172 104 190 C100 202 106 212 104 220" />
            <path d="M120 136 C116 154 124 172 120 190 C116 202 122 212 120 220" />
            <path d="M136 136 C132 154 140 172 136 190 C132 202 138 212 136 220" />
          </g>
        )}
        {config.outfitStyle === 'peacoat' && (
          <g>
            <path d="M120 124 L120 222" stroke={primary.dark} strokeWidth="2" />
            <path d="M100 124 L118 152 L106 156 Z" fill={primary.dark} />
            <path d="M140 124 L122 152 L134 156 Z" fill={primary.dark} />
            <circle cx="111" cy="166" r="3" fill={accent.main} />
            <circle cx="129" cy="166" r="3" fill={accent.main} />
            <circle cx="111" cy="186" r="3" fill={accent.main} />
            <circle cx="129" cy="186" r="3" fill={accent.main} />
          </g>
        )}
        {config.outfitStyle === 'turtleneckVest' && (
          <g>
            <path d="M90 124 L150 124 L154 218 L86 218 Z" fill={accent.main} fillOpacity="0.92" />
            <path d="M106 122 L120 148 L134 122 Z" fill={primary.light} />
          </g>
        )}
        {config.outfitStyle === 'cardigan' && (
          <g>
            <path d="M106 126 L134 126 L130 220 L110 220 Z" fill={accent.light} />
            <circle cx="120" cy="150" r="3" fill={primary.dark} />
            <circle cx="120" cy="172" r="3" fill={primary.dark} />
            <circle cx="120" cy="194" r="3" fill={primary.dark} />
          </g>
        )}
        {config.outfitStyle === 'fairIsle' && (
          <g>
            <path d="M76 150 Q120 162 164 150 L165 166 Q120 178 75 166 Z" fill={accent.main} />
            <path
              d="M84 156 L92 162 L100 156 L108 162 L116 156 L124 162 L132 156 L140 162 L148 156 L156 162"
              fill="none"
              stroke="#FAF6EF"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        )}
        {config.outfitStyle === 'pufferVest' && (
          <g>
            {/* Clean tailored winter vest with V-neck collar */}
            <path
              d="M84 122 L108 122 L120 146 L132 122 L156 122 L162 218 L78 218 Z"
              fill={accent.main}
            />
            <path d="M120 146 L120 218" stroke={accent.dark} strokeWidth="2" />
            <circle cx="113" cy="164" r="2.2" fill={primary.light} />
            <circle cx="113" cy="186" r="2.2" fill={primary.light} />
          </g>
        )}
        {config.outfitStyle === 'shawl' && (
          <path
            d="M78 134 Q120 176 162 134 L168 166 Q120 202 72 166 Z"
            fill={accent.main}
            fillOpacity="0.92"
          />
        )}
        {config.outfitStyle === 'collaredSweater' && (
          <g>
            <path d="M104 122 L120 138 L112 144 L98 128 Z" fill="#FAF6EF" />
            <path d="M136 122 L120 138 L128 144 L142 128 Z" fill="#FAF6EF" />
          </g>
        )}
        {config.outfitStyle === 'hoodieCoat' && (
          <path
            d="M90 124 C90 144 150 144 150 124"
            fill="none"
            stroke={accent.main}
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}
        {config.outfitStyle === 'hoodie' && (
          <g>
            {/* Cozy draped hoodie collar */}
            <path
              d="M84 122 Q120 148 156 122 Q158 138 120 144 Q82 138 84 122 Z"
              fill={primary.dark}
            />
            {/* Drawstrings */}
            <path d="M111 138 L109 164 M129 138 L131 164" stroke={accent.light} strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="109" cy="166" r="2" fill={accent.light} />
            <circle cx="131" cy="166" r="2" fill={accent.light} />
            {/* Front kangaroo pocket */}
            <path
              d="M92 184 L148 184 L154 212 L86 212 Z"
              fill={primary.dark}
              fillOpacity="0.5"
              stroke={primary.light}
              strokeWidth="1.2"
            />
          </g>
        )}
        {config.outfitStyle === 'denimJacket' && (
          <g>
            {/* Inner white tee */}
            <path d="M108 122 L132 122 L129 220 L111 220 Z" fill="#FAF6EF" />
            {/* Jean jacket lapels & seams */}
            <path d="M96 122 L111 144 L101 150 L88 128 Z" fill={primary.light} />
            <path d="M144 122 L129 144 L139 150 L152 128 Z" fill={primary.light} />
            <path d="M104 146 L104 220 M136 146 L136 220" stroke={primary.dark} strokeWidth="1.6" />
            {/* Chest pockets */}
            <rect x="85" y="154" width="22" height="20" rx="2" fill={primary.light} stroke={primary.dark} strokeWidth="1.2" />
            <rect x="133" y="154" width="22" height="20" rx="2" fill={primary.light} stroke={primary.dark} strokeWidth="1.2" />
            <circle cx="108" cy="164" r="2.2" fill="#C7A66B" />
            <circle cx="108" cy="186" r="2.2" fill="#C7A66B" />
          </g>
        )}
        {config.outfitStyle === 'winterCoat' && (
          <g>
            {/* Warm plush winter coat collar & quilting */}
            <path d="M84 122 Q120 144 156 122 L148 138 Q120 152 92 138 Z" fill={primary.light} />
            <path d="M120 138 L120 222" stroke={primary.dark} strokeWidth="2" />
            <path d="M78 164 Q120 170 162 164 M75 192 Q120 198 165 192" stroke={primary.dark} strokeOpacity="0.35" strokeWidth="1.8" fill="none" />
            <circle cx="111" cy="154" r="3" fill={accent.main} />
            <circle cx="129" cy="154" r="3" fill={accent.main} />
            <circle cx="111" cy="180" r="3" fill={accent.main} />
            <circle cx="129" cy="180" r="3" fill={accent.main} />
          </g>
        )}
        {config.outfitStyle === 'dressShirt' && (
          <g>
            {/* Crisp fold-down dress shirt collar */}
            <path
              d="M103 121 L120 137 L110 144 L97 126 Z"
              fill={primary.light}
              stroke={isCrispWhite ? '#94A3B8' : primary.dark}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M137 121 L120 137 L130 144 L143 126 Z"
              fill={primary.light}
              stroke={isCrispWhite ? '#94A3B8' : primary.dark}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Center button placket */}
            <line
              x1="120"
              y1="137"
              x2="120"
              y2="221"
              stroke={isCrispWhite ? '#94A3B8' : primary.dark}
              strokeOpacity="0.6"
              strokeWidth="1.4"
            />
            <circle cx="120" cy="150" r="2.1" fill={accent.dark} />
            <circle cx="120" cy="168" r="2.1" fill={accent.dark} />
            <circle cx="120" cy="186" r="2.1" fill={accent.dark} />
            <circle cx="120" cy="204" r="2.1" fill={accent.dark} />
            {/* Left chest pocket */}
            <rect
              x="131"
              y="152"
              width="16"
              height="16"
              rx="2"
              fill={primary.light}
              stroke={isCrispWhite ? '#94A3B8' : primary.dark}
              strokeWidth="1.1"
            />
          </g>
        )}
        {config.outfitStyle === 'haoriTracksuit' && (
          <g>
            {/* Inner sporty navy tracksuit top with white collar & athletic chest stripes */}
            <path
              d="M103 120 L137 120 L136 221 L104 221 Z"
              fill="#1E3A5F"
            />
            <rect x="108" y="118" width="24" height="7" rx="3" fill="#FAF6EF" />
            <line x1="120" y1="125" x2="120" y2="221" stroke="#93C5FD" strokeWidth="1.3" strokeOpacity="0.65" />
            <path d="M104 154 L136 154" stroke="#FAF6EF" strokeWidth="2.6" />
            <path d="M104 160 L136 160" stroke="#FAF6EF" strokeWidth="1.5" opacity="0.88" />

            {/* Open Japanese Haori front panels flush with torso (animated arms provide sleeves) */}
            <path
              d="M75 135 C77 123 91 120 105 120 L105 222 L71 220 Z"
              fill={primary.main}
            />
            <path
              d="M165 135 C163 123 149 120 135 120 L135 222 L169 220 Z"
              fill={primary.main}
            />

            {/* Classic wide vertical Haori lapel bands (eri) with crisp white & crimson red trim */}
            <path d="M98 120 L107 120 L107 222 L98 222 Z" fill={primary.dark} />
            <path d="M142 120 L133 120 L133 222 L142 222 Z" fill={primary.dark} />
            <line x1="107" y1="120" x2="107" y2="222" stroke="#FFFFFF" strokeWidth="1.8" />
            <line x1="133" y1="120" x2="133" y2="222" stroke="#FFFFFF" strokeWidth="1.8" />
            <line x1="103.5" y1="120" x2="103.5" y2="222" stroke="#DC2626" strokeWidth="1.5" />
            <line x1="136.5" y1="120" x2="136.5" y2="222" stroke="#DC2626" strokeWidth="1.5" />

            {/* Traditional braided red & white haori-himo tie cord across chest opening */}
            <path d="M107 172 Q120 177 133 172" fill="none" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="114.5" cy="174.5" r="2.6" fill="#FFFFFF" />
            <circle cx="114.5" cy="174.5" r="1.2" fill="#DC2626" />
            <circle cx="125.5" cy="174.5" r="2.6" fill="#FFFFFF" />
            <circle cx="125.5" cy="174.5" r="1.2" fill="#DC2626" />

            {/* Upper chest symmetrical Japanese diamond crest (hishi / kamon) — red & white */}
            <polygon points="87,138 94,145 87,152 80,145" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="87" cy="145" r="1.4" fill="#FFFFFF" />
            <polygon points="153,138 160,145 153,152 146,145" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="153" cy="145" r="1.4" fill="#FFFFFF" />

            {/* Mid-panel red & white Japanese cloud / wave motifs */}
            <path
              d="M77 173 Q82 168 87 173 T97 173"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M76 180 Q81 175 86 180 T97 180"
              fill="none"
              stroke="#DC2626"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M143 173 Q148 168 153 173 T163 173"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M143 180 Q149 175 154 180 T164 180"
              fill="none"
              stroke="#DC2626"
              strokeWidth="1.7"
              strokeLinecap="round"
            />

            {/* Lower hem bold double seigaiha wave band — red & white */}
            <path
              d="M73 206 Q80 199 87 206 Q94 199 101 206"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M73 211.5 Q80 205.5 87 211.5 Q94 205.5 101 211.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M73 216.5 Q80 212 87 216.5 Q94 212 101 216.5"
              fill="none"
              stroke="#DC2626"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="80" cy="204.5" r="1" fill="#FFFFFF" />
            <circle cx="94" cy="204.5" r="1" fill="#FFFFFF" />

            <path
              d="M139 206 Q146 199 153 206 Q160 199 167 206"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M139 211.5 Q146 205.5 153 211.5 Q160 205.5 167 211.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M139 216.5 Q146 212 153 216.5 Q160 212 167 216.5"
              fill="none"
              stroke="#DC2626"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="146" cy="204.5" r="1" fill="#FFFFFF" />
            <circle cx="160" cy="204.5" r="1" fill="#FFFFFF" />
          </g>
        )}
        {config.outfitStyle === 'leetcodeJacket' && (() => {
          const lcLight =
            config.outfitPrimary === 'warmIvory' ||
            config.outfitPrimary === 'crispWhite' ||
            config.outfitPrimary === 'oatmeal' ||
            config.outfitPrimary === 'sunnyYellow'
              ? '#1E293B'
              : '#FFFFFF';
          return (
            <g>
              {/* Athletic stand-up jacket collar */}
              <path
                d="M100 119 C106 116 134 116 140 119 L136 128 C128 131 112 131 104 128 Z"
                fill={primary.dark}
                stroke={primary.light}
                strokeWidth="1.1"
              />
              {/* Quarter-zip neckline & silver zipper pull tab */}
              <line
                x1="120"
                y1="122"
                x2="120"
                y2="134"
                stroke="#94A3B8"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <rect x="118.4" y="131" width="3.2" height="4.5" rx="1" fill="#CBD5E1" />
              {/* Subtle sporty shoulder/side seam piping */}
              <path
                d="M82 126 L77 190 M158 126 L163 190"
                fill="none"
                stroke={lcLight}
                strokeWidth="1.4"
                opacity="0.22"
                strokeLinecap="round"
              />
              {/* Iconic LeetCode emblem centered on upper chest */}
              <path
                d="M122.5 140.5 L111.5 151.5 C109.5 153.5 109.5 156.5 111.5 158.5 L114.5 161.5"
                fill="none"
                stroke={lcLight}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M116.5 146.5 L111.5 151.5 C109 154 109 157.5 111.5 160 L115.5 164 C118 166.5 122 166.5 124.5 164 L128.5 160"
                fill="none"
                stroke="#FFA116"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M119.5 155.5 L129.5 155.5"
                fill="none"
                stroke="#B3B3B3"
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Crisp LeetCode wordmark directly beneath the emblem */}
              <text
                x="120"
                y="176.5"
                textAnchor="middle"
                fontSize="9.8"
                fontWeight="700"
                fontFamily="system-ui, -apple-system, sans-serif"
                letterSpacing="0.2"
              >
                <tspan fill={lcLight}>Leet</tspan>
                <tspan fill="#FFA116">Code</tspan>
              </text>
            </g>
          );
        })()}

        {/* Cozy Scarf */}
        {(config.scarfVisible || config.outfitStyle === 'scarfWrap') && (
          <g>
            <g className="mls-char-scarf-sway">
              <path
                d="M128 132 C142 146 146 172 138 192 L122 188 C128 168 126 148 118 134 Z"
                fill={accent.dark}
              />
              <path
                d="M124 188 L122 194 M130 189 L129 195 M136 190 L136 196"
                stroke="#FAF6EF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
            <path
              d="M92 122 C104 136 136 136 148 122 C152 132 146 142 120 142 C94 142 88 132 92 122 Z"
              fill={accent.main}
            />
          </g>
        )}

        {/* Optional Festive Christmas Lapel Pin */}
        {config.hasFestivePin && (
          <g transform="translate(97, 148)">
            <ellipse cx="-4.5" cy="1.5" rx="3.8" ry="2.2" transform="rotate(-28 -4.5 1.5)" fill="#234D3C" />
            <ellipse cx="4.5" cy="1.5" rx="3.8" ry="2.2" transform="rotate(28 4.5 1.5)" fill="#31644F" />
            <path
              d="M0 -6.5 L1.8 -2 L6.5 -2 L2.8 1 L4.2 5.6 L0 2.8 L-4.2 5.6 L-2.8 1 L-6.5 -2 L-1.8 -2 Z"
              fill="#C7A66B"
              stroke="#8A6B35"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="0.4" r="1.4" fill="#9E3545" />
          </g>
        )}

        {/* Neck */}
        <rect x="110" y="106" width="20" height="22" rx="8" fill={skin.shadow} />

        {/* Head & Hair & Hat */}
        <g className={headAnimClass}>
          {/* Ears */}
          <circle cx="91" cy="88" r="7" fill={skin.shadow} />
          <circle cx="149" cy="88" r="7" fill={skin.shadow} />

          {/* Optional earring (Đăng Khoa) */}
          {config.hasEarring && (
            <g fill="none" stroke="#E2C78E" strokeWidth="2.2">
              <circle cx="89" cy="96" r="4" />
            </g>
          )}

          {/* Face oval */}
          <rect x="92" y="52" width="56" height="62" rx="28" fill={skin.base} />

          {/* Warm cheek blush (enhanced when rosyCheeks is enabled) */}
          <ellipse
            cx="104"
            cy="92"
            rx={config.rosyCheeks ? '7.5' : '6'}
            ry={config.rosyCheeks ? '4.4' : '3.5'}
            fill={config.rosyCheeks ? '#F08A95' : skin.blush}
            fillOpacity={config.rosyCheeks ? '0.68' : isMasculine ? '0.18' : '0.45'}
          />
          <ellipse
            cx="136"
            cy="92"
            rx={config.rosyCheeks ? '7.5' : '6'}
            ry={config.rosyCheeks ? '4.4' : '3.5'}
            fill={config.rosyCheeks ? '#F08A95' : skin.blush}
            fillOpacity={config.rosyCheeks ? '0.68' : isMasculine ? '0.18' : '0.45'}
          />
          {config.rosyCheeks && (
            <g stroke="#FAF6EF" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.85">
              <line x1="101" y1="90.5" x2="103" y2="92.8" />
              <line x1="104.8" y1="90.5" x2="106.8" y2="92.8" />
              <line x1="133.2" y1="90.5" x2="135.2" y2="92.8" />
              <line x1="137" y1="90.5" x2="139" y2="92.8" />
            </g>
          )}

          {/* Optional freckles */}
          {config.hasFreckles && (
            <g fill="#A86D52" fillOpacity="0.55">
              <circle cx="101" cy="89" r="1.1" />
              <circle cx="105" cy="91" r="1.1" />
              <circle cx="135" cy="89" r="1.1" />
              <circle cx="139" cy="91" r="1.1" />
            </g>
          )}

          {/* Eyes */}
          {eyeStyle === 'happyClosed' ? (
            <g fill="none" stroke="#2B2420" strokeWidth="2.4" strokeLinecap="round">
              <path d="M102.5 84.5 Q108 78.5 113.5 84.5" />
              <path d="M126.5 84.5 Q132 78.5 137.5 84.5" />
              {isFeminine && (
                <g strokeWidth="1.5">
                  <path d="M102.5 83 L99.5 80.5" />
                  <path d="M137.5 83 L140.5 80.5" />
                </g>
              )}
            </g>
          ) : eyeStyle === 'wink' ? (
            <>
              <g className="mls-char-blink">
                <ellipse cx="108" cy="83" rx="2.7" ry="3.2" fill="#2B2420" />
                {isFeminine && (
                  <path
                    d="M105 80 L102 78"
                    stroke="#2B2420"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                )}
              </g>
              <g fill="none" stroke="#2B2420" strokeWidth="2.4" strokeLinecap="round">
                <path d="M126.5 84 Q132 78.5 137.5 84" />
                {isFeminine && <path d="M137.5 82.8 L140.5 80.3" strokeWidth="1.5" />}
              </g>
            </>
          ) : (
            <g className="mls-char-blink">
              <ellipse cx="108" cy="83" rx="2.7" ry="3.2" fill="#2B2420" />
              <ellipse cx="132" cy="83" rx="2.7" ry="3.2" fill="#2B2420" />
              {isFeminine && (
                <g stroke="#2B2420" strokeWidth="1.4" strokeLinecap="round">
                  <path d="M105 80 L102 78" />
                  <path d="M135 80 L138 78" />
                </g>
              )}
            </g>
          )}

          {/* Eyebrows */}
          <path
            d="M102 75 Q108 73 113 75"
            fill="none"
            stroke={hair.main}
            strokeWidth={isFeminine ? '1.6' : '2.2'}
            strokeLinecap="round"
          />
          <path
            d="M127 75 Q132 73 138 75"
            fill="none"
            stroke={hair.main}
            strokeWidth={isFeminine ? '1.6' : '2.2'}
            strokeLinecap="round"
          />

          {/* Nose & Mouth */}
          <path
            d="M120 84 Q123 90 119 92"
            fill="none"
            stroke={skin.shadow}
            strokeWidth="2"
            strokeLinecap="round"
          />
          {mouthStyle === 'bigLaugh' ? (
            <g>
              <path
                d="M109 96 Q120 97 131 96 C131 108 109 108 109 96 Z"
                fill="#8C363E"
              />
              <path d="M111 97 Q120 98 129 97 L127 100 L113 100 Z" fill="#FAF6EF" />
            </g>
          ) : mouthStyle === 'singing' ? (
            <g>
              <ellipse cx="120" cy="100.5" rx="5.5" ry="6.5" fill="#8C363E" />
              <ellipse cx="120" cy="104" rx="3.2" ry="2.2" fill="#E07A84" />
            </g>
          ) : mouthStyle === 'wideSmile' ? (
            <path
              d="M110 96.5 Q120 106.5 130 96.5"
              fill="none"
              stroke="#7A493E"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M112 98 Q120 105 128 98"
              fill="none"
              stroke="#7A493E"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          )}

          {/* Optional cozy round glasses or softly tinted sunglasses */}
          {config.hasGlasses &&
            (config.glassesStyle === 'tintedSunglasses' ? (
              <g>
                <rect
                  x="98.5"
                  y="75.5"
                  width="19"
                  height="14.5"
                  rx="4.5"
                  fill="#1E293B"
                  fillOpacity="0.42"
                  stroke="#1F2937"
                  strokeWidth="2"
                />
                <rect
                  x="122.5"
                  y="75.5"
                  width="19"
                  height="14.5"
                  rx="4.5"
                  fill="#1E293B"
                  fillOpacity="0.42"
                  stroke="#1F2937"
                  strokeWidth="2"
                />
                <path d="M117.5 81 Q120 79.5 122.5 81" fill="none" stroke="#1F2937" strokeWidth="2" />
                <path d="M91 79 L98.5 80 M141.5 80 L149 79" fill="none" stroke="#1F2937" strokeWidth="1.6" />
                <line x1="102" y1="86" x2="107" y2="78.5" stroke="#FFFFFF" strokeOpacity="0.42" strokeWidth="1.4" strokeLinecap="round" />
                <line x1="126" y1="86" x2="131" y2="78.5" stroke="#FFFFFF" strokeOpacity="0.42" strokeWidth="1.4" strokeLinecap="round" />
              </g>
            ) : (
              <g fill="none" stroke="#3B312B" strokeWidth="1.9">
                <circle cx="108" cy="83" r="8.5" />
                <circle cx="132" cy="83" r="8.5" />
                <path d="M116.5 83 L123.5 83" />
                <path d="M92 81 L99.5 82 M140.5 82 L148 81" strokeWidth="1.5" />
              </g>
            ))}

          {/* Front Hair Styles */}
          {config.hairStyle === 'manBun' && (
            <g>
              {/* Single neat top-back man-bun + dark elastic tie */}
              <circle cx="120" cy="34" r="11.5" fill={hair.main} />
              <rect x="111" y="42" width="18" height="4" rx="2" fill="#3F393D" />
              <path
                d="M91 74 C90 47 108 41 120 41 C132 41 150 47 149 74 C138 58 102 58 91 74 Z"
                fill={hair.main}
              />
              <path
                d="M106 49 Q120 44 134 49"
                fill="none"
                stroke={hair.highlight}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          )}
          {config.hairStyle === 'longMale' && (
            <g>
              <path
                d="M89 75 C87 46 108 38 128 41 C146 44 153 56 150 75 C142 58 123 54 108 61 C99 65 94 70 89 75 Z"
                fill={hair.main}
              />
              {/* Subtle side-swept strand & highlight */}
              <path
                d="M104 49 Q122 46 138 52"
                fill="none"
                stroke={hair.highlight}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          )}
          {config.hairStyle === 'shortCrop' && (
            <path
              d="M91 74 C90 48 112 42 124 44 C140 46 150 56 149 74 C140 62 110 60 91 74 Z"
              fill={hair.main}
            />
          )}
          {config.hairStyle === 'texturedQuiff' && (
            <path
              d="M90 76 C88 48 108 36 130 40 C148 44 152 60 148 76 C142 62 126 56 112 62 C102 66 96 70 90 76 Z"
              fill={hair.main}
            />
          )}
          {config.hairStyle === 'sidePart' && (
            <path
              d="M90 78 C88 50 108 42 128 44 C146 46 152 58 149 76 C140 60 120 56 106 66 C98 70 94 74 90 78 Z"
              fill={hair.main}
            />
          )}
          {config.hairStyle === 'curlyCloud' && (
            <g fill={hair.main}>
              <circle cx="96" cy="60" r="14" />
              <circle cx="114" cy="48" r="16" />
              <circle cx="134" cy="52" r="15" />
              <circle cx="145" cy="66" r="12" />
              <circle cx="92" cy="72" r="10" />
            </g>
          )}
          {config.hairStyle === 'highBun' && (
            <g fill={hair.main}>
              <circle cx="120" cy="36" r="15" />
              <path d="M91 76 C92 50 108 44 120 44 C132 44 148 50 149 76 C136 62 104 62 91 76 Z" />
              <path
                d="M108 44 Q120 49 132 44"
                fill="none"
                stroke={accent.main}
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          )}
          {config.hairStyle === 'pixie' && (
            <path
              d="M90 76 C88 50 108 42 124 44 C142 46 152 58 148 74 C136 64 126 60 116 66 C106 70 96 72 90 76 Z"
              fill={hair.main}
            />
          )}
          {config.hairStyle === 'buzzFade' && (
            <path
              d="M92 66 C94 49 110 46 120 46 C130 46 146 49 148 66 C136 59 104 59 92 66 Z"
              fill={hair.main}
            />
          )}
          {(config.hairStyle === 'wavyBob' ||
            config.hairStyle === 'longStraight' ||
            config.hairStyle === 'lowPonytail' ||
            config.hairStyle === 'braidedTwin' ||
            config.hairStyle === 'shoulderSweep') && (
            <path
              d="M90 78 C90 48 108 42 120 42 C132 42 150 48 150 78 C138 62 126 58 120 64 C114 58 102 62 90 78 Z"
              fill={hair.main}
            />
          )}

          {/* Hats & Festive Headwear */}
          {config.hat === 'santaHat' && (
            <g>
              <path
                d="M89 58 C94 34 118 22 146 34 C156 38 164 50 164 60 C154 58 148 54 142 52 C126 48 104 50 89 58 Z"
                fill="#9E3545"
              />
              <rect x="86" y="51" width="66" height="12" rx="6" fill="#FAF6EF" />
              <circle cx="164" cy="60" r="7" fill="#FAF6EF" />
            </g>
          )}
          {config.hat === 'ribbedBeanie' && (
            <g>
              <path d="M90 58 C92 34 108 28 120 28 C132 28 148 34 150 58 Z" fill={accent.main} />
              <rect x="87" y="50" width="66" height="12" rx="6" fill={accent.dark} />
              <circle cx="120" cy="24" r="7" fill="#FAF6EF" />
            </g>
          )}
          {config.hat === 'beret' && (
            <g>
              <path
                d="M84 56 C86 38 112 30 138 36 C154 40 158 50 148 56 Z"
                fill={primary.dark}
              />
              <path d="M122 33 L124 27" stroke={primary.dark} strokeWidth="3" strokeLinecap="round" />
            </g>
          )}
          {config.hat === 'antlerBand' && (
            <g stroke="#6B5144" strokeWidth="3.5" fill="none" strokeLinecap="round">
              <path d="M98 54 C94 42 98 30 92 22 M96 36 L86 30 M97 42 L104 34" />
              <path d="M142 54 C146 42 142 30 148 22 M144 36 L154 30 M143 42 L136 34" />
              <path d="M94 56 Q120 44 146 56" stroke="#9E3545" strokeWidth="4" />
            </g>
          )}
          {config.hat === 'earmuffs' && (
            <g>
              <path
                d="M90 84 C88 46 106 38 120 38 C134 38 152 46 150 84"
                fill="none"
                stroke="#6B5144"
                strokeWidth="4"
              />
              <circle cx="88" cy="86" r="10" fill={accent.main} />
              <circle cx="152" cy="86" r="10" fill={accent.main} />
            </g>
          )}
          {config.hat === 'gradCapBlue' && (
            <g>
              {/* Blue mortarboard base & flat diamond cap */}
              <path d="M96 54 L96 42 Q120 47 144 42 L144 54 Q120 60 96 54 Z" fill="#1D4ED8" />
              <polygon points="120,24 162,38 120,51 78,38" fill="#2563EB" stroke="#1E40AF" strokeWidth="1.5" />
              <circle cx="120" cy="38" r="3" fill="#E2C78E" />
              {/* Gently swaying gold tassel */}
              <g className="mls-char-scarf-sway">
                <path d="M120 38 L150 44 L151 64" fill="none" stroke="#E2C78E" strokeWidth="2.4" strokeLinecap="round" />
                <ellipse cx="151" cy="67" rx="3" ry="5" fill="#E2C78E" />
              </g>
            </g>
          )}
          {config.hat === 'backwardCap' && (
            <g>
              {/* Snug baseball cap crown */}
              <path
                d="M90 58 C91 34 107 27 121 27 C136 27 150 35 151 58 Z"
                fill="#2B3648"
              />
              {/* Top button & panel stitch */}
              <circle cx="121" cy="27" r="2.5" fill="#C7A66B" />
              <path d="M121 27 Q114 42 114 56" fill="none" stroke="#1E293B" strokeWidth="1.4" />
              {/* Front forehead snapback cutout + adjustment strap */}
              <path d="M106 58 A14 11 0 0 1 134 58 Z" fill={skin.base} />
              <rect x="107" y="51" width="26" height="4.5" rx="2" fill="#E2C78E" />
              {/* Backward visor / bill pointing out to the back-right */}
              <path
                d="M144 50 L174 52 C177 54 176 58 171 58 L143 57 Z"
                fill="#1E293B"
              />
            </g>
          )}
          {config.hat === 'swimGoggles' && (
            <g>
              {/* Snug black silicone strap wrapping across forehead */}
              <path
                d="M91 64 Q120 58 149 64"
                fill="none"
                stroke="#0F172A"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Curved silicone nose bridge */}
              <path
                d="M115.5 61 Q120 57 124.5 61"
                fill="none"
                stroke="#0F172A"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Left aqua-tinted swim goggle lens & dark gasket rim */}
              <rect
                x="96"
                y="53"
                width="20.5"
                height="14.5"
                rx="7"
                fill="#38BDF8"
                stroke="#0F172A"
                strokeWidth="2.6"
              />
              <rect x="99" y="56" width="14.5" height="8.5" rx="4.2" fill="#0284C7" fillOpacity="0.45" />
              <line x1="100.5" y1="63" x2="106.5" y2="56.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.88" />
              <circle cx="110.5" cy="57.5" r="1.1" fill="#FFFFFF" opacity="0.8" />
              {/* Right aqua-tinted swim goggle lens & dark gasket rim */}
              <rect
                x="123.5"
                y="53"
                width="20.5"
                height="14.5"
                rx="7"
                fill="#38BDF8"
                stroke="#0F172A"
                strokeWidth="2.6"
              />
              <rect x="126.5" y="56" width="14.5" height="8.5" rx="4.2" fill="#0284C7" fillOpacity="0.45" />
              <line x1="128" y1="63" x2="134" y2="56.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.88" />
              <circle cx="138" cy="57.5" r="1.1" fill="#FFFFFF" opacity="0.8" />
            </g>
          )}

          {/* Headphones over head */}
          {config.accessory === 'headphones' && (
            <g>
              <path
                d="M90 82 C88 44 106 36 120 36 C134 36 152 44 150 82"
                fill="none"
                stroke="#2B2420"
                strokeWidth="4.5"
              />
              <rect x="82" y="75" width="11" height="20" rx="5" fill="#C7A66B" />
              <rect x="147" y="75" width="11" height="20" rx="5" fill="#C7A66B" />
            </g>
          )}
          {config.accessory === 'orangeHeadphones' && (
            <g>
              <path
                d="M88 84 C86 41 105 32 120 32 C135 32 154 41 152 84"
                fill="none"
                stroke="#EA580C"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <rect x="79" y="73" width="13" height="24" rx="6" fill="#F97316" stroke="#C2410C" strokeWidth="1.5" />
              <rect x="148" y="73" width="13" height="24" rx="6" fill="#F97316" stroke="#C2410C" strokeWidth="1.5" />
              <rect x="82" y="77" width="4" height="16" rx="2" fill="#FED7AA" />
              <rect x="154" y="77" width="4" height="16" rx="2" fill="#FED7AA" />
            </g>
          )}
        </g>

        {/* Right Arm & Interactive Props */}
        <g
          className={
            config.idleMotion === 'sip-cocoa'
              ? 'mls-char-sip'
              : config.idleMotion === 'hug-gift'
              ? 'mls-char-hug'
              : ''
          }
        >
          {config.accessory === 'cocoaMug' && (
            <g>
              <path d="M160 142 C176 160 170 180 152 182" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <circle cx="150" cy="182" r="8.5" fill={skin.base} />
              <rect x="136" y="168" width="22" height="22" rx="4" fill="#FAF6EF" stroke="#9E3545" strokeWidth="2" />
              <path d="M158 174 C164 174 164 184 158 184" fill="none" stroke="#9E3545" strokeWidth="2.5" />
              <path
                className="mls-char-steam"
                d="M143 163 Q140 156 144 150 M150 163 Q153 155 149 149"
                fill="none"
                stroke="#C7A66B"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          )}

          {config.accessory === 'matchaLatte' && (
            <g>
              <path d="M160 142 C176 160 170 180 152 182" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <circle cx="150" cy="182" r="8.5" fill={skin.base} />
              {/* Iced Matcha Latte cup */}
              <path d="M137 166 L159 166 L155 196 L141 196 Z" fill="#FAF6EF" stroke="#CBD5E1" strokeWidth="1.5" />
              {/* Green matcha swirl layer */}
              <path d="M138.5 168 L157.5 168 L156 183 L140 183 Z" fill="#6BA353" />
              {/* Dome lid + straw */}
              <path d="M136 166 Q148 156 160 166 Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1.2" />
              <line x1="149" y1="146" x2="147" y2="176" stroke="#234D3C" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}

          {config.accessory === 'chageeTea' && (
            <g>
              <path d="M160 142 C176 160 172 180 155 182" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <circle cx="154" cy="182" r="8.5" fill={skin.base} />
              {/* Deep dark royal-blue CHAGEE tall milk tea cup */}
              <path d="M133 160 L163 160 L158 200 L138 200 Z" fill="#143475" stroke="#0E2450" strokeWidth="1.4" />
              <path d="M134 166 L162 166" stroke="#C7A66B" strokeWidth="1.5" />
              <path d="M137.5 193 L158.5 193" stroke="#C7A66B" strokeWidth="1.5" />
              <text
                x="148"
                y="182"
                textAnchor="middle"
                fontSize="5.2"
                fontWeight="700"
                letterSpacing="0.4"
                fill="#FAF6EF"
              >
                CHAGEE
              </text>
              <rect x="132" y="155" width="32" height="5.5" rx="2" fill="#FAF6EF" stroke="#CBD5E1" strokeWidth="0.8" />
              <line x1="154" y1="141" x2="150" y2="156" stroke="#C7A66B" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}

          {config.accessory === 'gameController' && (
            <g>
              {/* Both arms holding ergonomic gamepad */}
              <path d="M160 142 C173 164 165 186 146 188" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              {/* Gamepad body & grips */}
              <path
                d="M94 176 Q120 172 146 176 L152 198 C153 205 144 208 139 201 L134 193 L106 193 L101 201 C96 208 87 205 88 198 Z"
                fill="#272C35"
                stroke="#181B21"
                strokeWidth="1.5"
              />
              {/* Left D-pad */}
              <rect x="98" y="182" width="10" height="3" rx="1" fill="#E2E8F0" />
              <rect x="101.5" y="178.5" width="3" height="10" rx="1" fill="#E2E8F0" />
              {/* Analog sticks */}
              <circle cx="113" cy="189" r="3.2" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
              <circle cx="127" cy="189" r="3.2" fill="#475569" stroke="#94A3B8" strokeWidth="1" />
              {/* Right action buttons */}
              <circle cx="137" cy="179" r="1.8" fill="#FACC15" />
              <circle cx="141" cy="183" r="1.8" fill="#EF4444" />
              <circle cx="137" cy="187" r="1.8" fill="#22C55E" />
              <circle cx="133" cy="183" r="1.8" fill="#3B82F6" />
              {/* Hands gripping left & right */}
              <circle cx="92" cy="188" r="8" fill={skin.base} />
              <circle cx="148" cy="188" r="8" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'giftBox' && (
            <g>
              <path d="M160 142 C174 164 166 188 144 190" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <rect x="96" y="168" width="48" height="40" rx="5" fill="#9E3545" />
              <rect x="93" y="164" width="54" height="10" rx="3" fill="#B5495E" />
              <rect x="116" y="164" width="8" height="44" fill="#C7A66B" />
              <path d="M120 164 C112 156 106 162 114 164 M120 164 C128 156 134 162 126 164" fill="none" stroke="#C7A66B" strokeWidth="2.5" />
              <circle cx="96" cy="188" r="8.5" fill={skin.base} />
              <circle cx="144" cy="188" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'openBook' && (
            <g>
              <path d="M160 142 C172 162 166 184 148 186" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <path d="M100 176 L124 172 L124 202 L100 206 Z" fill="#FAF6EF" stroke="#6B5144" strokeWidth="2" />
              <path d="M148 176 L124 172 L124 202 L148 206 Z" fill="#F3ECE0" stroke="#6B5144" strokeWidth="2" />
              <circle cx="148" cy="188" r="8" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'candyCane' && (
            <g>
              <path d="M160 142 C174 162 172 184 160 192" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <path d="M162 206 L162 162 C162 152 176 152 176 162" fill="none" stroke="#FAF6EF" strokeWidth="7" strokeLinecap="round" />
              <path d="M162 206 L162 162 C162 152 176 152 176 162" fill="none" stroke="#9E3545" strokeWidth="7" strokeDasharray="6 6" strokeLinecap="round" />
              <circle cx="160" cy="192" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'pineBranch' && (
            <g>
              <path d="M160 142 C174 162 172 184 160 192" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <path d="M158 196 L176 164" stroke="#6B5144" strokeWidth="3" strokeLinecap="round" />
              <path d="M164 184 L154 176 M168 176 L158 168 M172 170 L164 160 M166 182 L178 178 M170 174 L182 172" stroke="#234D3C" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="168" cy="176" r="3" fill="#9E3545" />
              <circle cx="160" cy="192" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'lantern' && (
            <g>
              <path d="M160 142 C174 160 176 178 168 184" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <circle cx="168" cy="184" r="8.5" fill={skin.base} />
              <path d="M168 188 L168 198" stroke="#6B5144" strokeWidth="2" />
              <rect x="158" y="198" width="20" height="26" rx="4" fill="#234D3C" stroke="#C7A66B" strokeWidth="2" />
              <rect x="163" y="203" width="10" height="16" rx="2" fill="#FBE192" />
            </g>
          )}

          {config.accessory === 'fishingRod' && (
            <g>
              <path d="M160 142 C176 160 174 180 162 186" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              {/* Arched fishing rod */}
              <path d="M156 196 Q178 140 202 84" fill="none" stroke="#6B5144" strokeWidth="3.5" strokeLinecap="round" />
              {/* Fishing line + bobber */}
              <g className="mls-char-scarf-sway">
                <line x1="202" y1="84" x2="202" y2="156" stroke="#64748B" strokeWidth="1.2" />
                <circle cx="202" cy="161" r="5" fill="#FAF6EF" stroke="#475569" strokeWidth="1" />
                <path d="M197 161 A5 5 0 0 1 207 161 Z" fill="#DC2626" />
              </g>
              <circle cx="162" cy="186" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'microphone' && (
            <g>
              {isCrispWhite && (
                <path
                  d="M160 142 C178 144 174 126 150 120"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth={armWidth + 2.5}
                  strokeLinecap="round"
                />
              )}
              <path
                d="M160 142 C178 144 174 126 150 120"
                fill="none"
                stroke={primary.main}
                strokeWidth={armWidth}
                strokeLinecap="round"
              />
              {/* Sleek handheld microphone raised toward singing mouth */}
              <g transform="translate(150, 120) rotate(-42)">
                <rect x="-4.5" y="-12" width="9" height="28" rx="3.5" fill="#2B2420" />
                <rect x="-4.5" y="-10" width="9" height="3.2" fill="#C7A66B" />
                <circle cx="0" cy="-18" r="8.5" fill="#CBD5E1" stroke="#475569" strokeWidth="1.6" />
                <line x1="-8" y1="-18" x2="8" y2="-18" stroke="#475569" strokeWidth="1.4" />
                <path d="M-5 -22.5 Q0 -24.5 5 -22.5" fill="none" stroke="#64748B" strokeWidth="1" />
              </g>
              {/* Musical notes floating as he sings */}
              <text x="166" y="88" fontSize="14" fontWeight="bold" fill="#9E3545">♪</text>
              <text x="182" y="72" fontSize="16" fontWeight="bold" fill="#C7A66B">♫</text>
              <path
                d="M158 95 Q163 101 159 108"
                fill="none"
                stroke="#C7A66B"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="150" cy="120" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'germanFlag' && (
            <g>
              <path d="M160 142 C176 156 178 174 166 182" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              {/* Flagpole */}
              <line x1="168" y1="196" x2="168" y2="104" stroke="#6B5144" strokeWidth="3.5" strokeLinecap="round" />
              {/* German Flag (Black / Red / Gold) */}
              <g className="mls-char-scarf-sway">
                <rect x="169" y="106" width="42" height="9" fill="#1A1A1A" />
                <rect x="169" y="115" width="42" height="9" fill="#DD0000" />
                <rect x="169" y="124" width="42" height="9" fill="#FFCE00" />
                <rect x="169" y="106" width="42" height="27" fill="none" stroke="#6B5144" strokeOpacity="0.25" strokeWidth="1" />
              </g>
              <circle cx="166" cy="182" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'badmintonRacket' && (
            <g>
              <path d="M160 142 C176 156 178 174 166 182" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              {/* Racket shaft & head */}
              <line x1="165" y1="188" x2="184" y2="138" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
              <ellipse cx="192" cy="116" rx="15" ry="21" transform="rotate(20 192 116)" fill="rgba(255,255,255,0.45)" stroke="#234D3C" strokeWidth="3" />
              <g stroke="#64748B" strokeWidth="0.8" opacity="0.7">
                <line x1="182" y1="108" x2="202" y2="116" />
                <line x1="180" y1="117" x2="201" y2="125" />
                <line x1="188" y1="99" x2="184" y2="132" />
                <line x1="196" y1="101" x2="192" y2="134" />
              </g>
              {/* Shuttlecock */}
              <polygon points="164,96 174,88 178,99" fill="#FAF6EF" stroke="#94A3B8" strokeWidth="1" />
              <circle cx="163" cy="96" r="3" fill="#9E3545" />
              <circle cx="166" cy="182" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'paintPalette' && (
            <g>
              {/* Right hand holding paintbrush */}
              <path d="M160 142 C176 158 174 176 160 182" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <line x1="158" y1="188" x2="178" y2="146" stroke="#8A6B5C" strokeWidth="3" strokeLinecap="round" />
              <path d="M178 146 L183 138 L176 142 Z" fill="#9E3545" />
              <circle cx="160" cy="182" r="8.5" fill={skin.base} />
              {/* Wooden artist palette in front-left */}
              <ellipse cx="92" cy="186" rx="22" ry="15" transform="rotate(-12 92 186)" fill="#DFBE95" stroke="#8A6B5C" strokeWidth="1.5" />
              <circle cx="80" cy="182" r="3.5" fill="#DC2626" />
              <circle cx="90" cy="177" r="3.5" fill="#EAB308" />
              <circle cx="101" cy="180" r="3.5" fill="#2563EB" />
              <circle cx="97" cy="191" r="3.5" fill="#16A34A" />
              <circle cx="83" cy="191" r="2.8" fill="#FAF6EF" />
            </g>
          )}

          {config.accessory === 'chineseCalligraphy' && (
            <g>
              {/* Scroll held on left + brush in right hand */}
              <path d="M160 142 C174 160 168 180 154 184" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <rect x="86" y="164" width="52" height="44" rx="2" fill="#FAF6EF" stroke="#C7A66B" strokeWidth="2" />
              <rect x="82" y="162" width="60" height="6" rx="3" fill="#6B5144" />
              <rect x="82" y="204" width="60" height="6" rx="3" fill="#6B5144" />
              <text
                x="112"
                y="196"
                textAnchor="middle"
                fontSize="24"
                fontWeight="700"
                fill="#1E1B18"
              >
                福
              </text>
              {/* Calligraphy brush */}
              <line x1="154" y1="186" x2="140" y2="160" stroke="#6B5144" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M140 160 L135 153 L142 156 Z" fill="#1E1B18" />
              <circle cx="154" cy="184" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'carryBackpack' && (
            <g>
              <path d="M160 142 C174 162 174 184 162 194" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              <circle cx="162" cy="194" r="8.5" fill={skin.base} />
              {/* Structured suitcase-style carry backpack held by handle */}
              <path d="M162 194 L172 194 C176 194 176 202 172 202 L162 202" fill="none" stroke="#2B2420" strokeWidth="3" />
              <rect x="150" y="202" width="44" height="36" rx="6" fill="#2B3648" stroke="#1E293B" strokeWidth="1.5" />
              <line x1="150" y1="214" x2="194" y2="214" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 2" />
              <rect x="160" y="220" width="24" height="10" rx="2" fill="#3B4961" />
            </g>
          )}

          {config.accessory === 'bingsuBowl' && (
            <g>
              {/* Left & right arms holding a Mango Bingsu bowl */}
              <path d="M160 142 C174 164 166 186 146 190" fill="none" stroke={primary.main} strokeWidth={armWidth} strokeLinecap="round" />
              {/* Silver dessert spoon */}
              <line x1="139" y1="158" x2="128" y2="180" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
              <ellipse cx="141" cy="155" rx="4.5" ry="3" transform="rotate(-24 141 155)" fill="#CBD5E1" />
              {/* Creamy pale-yellow mango shaved-ice mound & syrup */}
              <path d="M98 184 Q102 161 120 158 Q138 161 142 184 Z" fill="#FEF9C3" stroke="#FDE047" strokeWidth="1.3" />
              <path
                d="M103 176 Q111 168 120 174 Q129 168 137 176"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.85"
              />
              {/* Bright yellow mango cubes */}
              <rect x="105" y="170" width="6.5" height="6.5" rx="1.5" fill="#FACC15" stroke="#D97706" strokeWidth="0.9" />
              <rect x="117" y="172" width="6.5" height="6.5" rx="1.5" fill="#F59E0B" stroke="#D97706" strokeWidth="0.9" />
              <rect x="128" y="169" width="6.5" height="6.5" rx="1.5" fill="#FACC15" stroke="#D97706" strokeWidth="0.9" />
              {/* Whole ripe golden-yellow mango perched prominently on top */}
              <g transform="translate(120, 154) rotate(-14)">
                <path
                  d="M-12 2 C-13 -7 -5 -12 4 -10 C12 -8 15 -1 12 6 C9 12 -2 12 -8 9 C-11 7 -12 5 -12 2 Z"
                  fill="#FACC15"
                  stroke="#D97706"
                  strokeWidth="1.3"
                />
                <path
                  d="M-6 6 C1 9 8 7 10 1"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.6"
                />
                <ellipse cx="-3" cy="-4.5" rx="4.5" ry="2.2" transform="rotate(-15 -3 -4.5)" fill="#FEFCE8" opacity="0.85" />
                <path d="M2 -10 Q3 -14 5 -15" fill="none" stroke="#6B5144" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M4 -12 Q12 -17 15 -11 Q10 -8 4 -12 Z" fill="#16A34A" stroke="#15803D" strokeWidth="0.9" />
              </g>
              {/* Pastel pink dessert bowl */}
              <path d="M94 182 L146 182 C144 203 134 210 120 210 C106 210 96 203 94 182 Z" fill="#F29DB4" stroke="#D97B95" strokeWidth="1.6" />
              <ellipse cx="120" cy="182" rx="26" ry="4" fill="#FAD4DF" />
              <rect x="110" y="209" width="20" height="4" rx="2" fill="#D97B95" />
              {/* Hands cradling the bowl */}
              <circle cx="94" cy="190" r="8.5" fill={skin.base} />
              <circle cx="146" cy="190" r="8.5" fill={skin.base} />
            </g>
          )}

          {config.accessory === 'dumbbell' && (
            <g>
              <path
                d={isMuscular ? 'M170 140 C188 152 188 172 175 178' : 'M160 142 C178 154 178 172 167 178'}
                fill="none"
                stroke={primary.main}
                strokeWidth={armWidth}
                strokeLinecap="round"
              />
              <g transform={isMuscular ? 'translate(175, 178) rotate(-22)' : 'translate(167, 178) rotate(-22)'}>
                {/* Steel dumbbell handle bar */}
                <rect x="-21" y="-3" width="42" height="6" rx="2.5" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
                {/* Inner iron weight plates */}
                <rect x="-18" y="-11" width="6.5" height="22" rx="2" fill="#334155" stroke="#1E293B" strokeWidth="1.2" />
                <rect x="11.5" y="-11" width="6.5" height="22" rx="2" fill="#334155" stroke="#1E293B" strokeWidth="1.2" />
                {/* Outer chunky weight plates + metallic highlight */}
                <rect x="-24" y="-14" width="7" height="28" rx="2.5" fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
                <rect x="17" y="-14" width="7" height="28" rx="2.5" fill="#1E293B" stroke="#0F172A" strokeWidth="1.2" />
                <rect x="-22.5" y="-10" width="2" height="16" rx="1" fill="#64748B" />
                <rect x="18.5" y="-10" width="2" height="16" rx="1" fill="#64748B" />
                {/* Fist gripping bar */}
                <circle cx="0" cy="0" r="8.5" fill={skin.base} />
                <path d="M-4 -3 Q0 -5 4 -3" fill="none" stroke={skin.shadow} strokeWidth="1.3" strokeLinecap="round" />
              </g>
            </g>
          )}

          {config.accessory === 'duckSwimRing' && (
            <g>
              {/* Glossy bright yellow inflatable front tube */}
              <path
                d="M56 204 C56 222 86 227 120 227 C154 227 184 222 184 204 C184 196 177 194 170 197 C157 205 140 208 120 208 C100 208 83 205 70 197 C63 194 56 196 56 204 Z"
                fill="#FACC15"
                stroke="#B45309"
                strokeWidth="1.6"
              />
              {/* Underside warm yellow shading curve */}
              <path
                d="M66 215 C88 224 152 224 174 215"
                fill="none"
                stroke="#EAB308"
                strokeWidth="3.8"
                strokeLinecap="round"
                opacity="0.72"
              />
              {/* Glossy inflatable shine arcs */}
              <path
                d="M76 209 C92 214 106 215 118 215"
                fill="none"
                stroke="#FEF9C3"
                strokeWidth="2.6"
                strokeLinecap="round"
                opacity="0.9"
              />
              <path
                d="M142 214 C154 213 164 211 171 207"
                fill="none"
                stroke="#FEF9C3"
                strokeWidth="2.6"
                strokeLinecap="round"
                opacity="0.9"
              />
              {/* Cute little sculpted duck wing on front-left of the ring */}
              <path
                d="M83 212 C89 208 98 210 100 216 C94 220 85 218 83 212 Z"
                fill="#FDE047"
                stroke="#D97706"
                strokeWidth="1.2"
              />

              {/* Adorable Rubber Duck Head on left-front */}
              <path
                d="M56 204 C56 194 58 189 65 189 C72 189 74 196 74 204 Z"
                fill="#FACC15"
                stroke="#B45309"
                strokeWidth="1.4"
              />
              <circle
                cx="64"
                cy="181"
                r="13.5"
                fill="#FACC15"
                stroke="#B45309"
                strokeWidth="1.5"
              />
              <ellipse
                cx="67.5"
                cy="174.5"
                rx="4.2"
                ry="2"
                transform="rotate(-18 67.5 174.5)"
                fill="#FEF9C3"
                opacity="0.9"
              />
              {/* Cute feather tuft on top of duck head */}
              <path
                d="M63 167.5 Q61 162.5 65.5 164.5 Q67.5 161.5 68.5 167.5"
                fill="#FACC15"
                stroke="#B45309"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Bright orange duck bill pointing left */}
              <path
                d="M52 180 C44 179 41 182 43 185.5 C46 188 52 187.5 55 185 Z"
                fill="#F97316"
                stroke="#C2410C"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path
                d="M45 184.2 Q49 185.2 53 183.5"
                fill="none"
                stroke="#9A3412"
                strokeWidth="1"
                strokeLinecap="round"
              />
              {/* Shiny black eye, catchlight & rosy cheek */}
              <circle cx="59.5" cy="178.5" r="2.4" fill="#1E1B18" />
              <circle cx="60.2" cy="177.8" r="0.85" fill="#FFFFFF" />
              <ellipse cx="64" cy="183.5" rx="2.6" ry="1.6" fill="#FDA4AF" opacity="0.85" />

              {/* Right Arm resting playfully ON TOP of the right side of the swim ring */}
              <path
                d={isMuscular ? 'M170 140 C186 160 184 184 170 197' : 'M160 142 C176 160 176 184 164 197'}
                fill="none"
                stroke={primary.main}
                strokeWidth={armWidth}
                strokeLinecap="round"
              />
              <circle cx={isMuscular ? 169 : 163} cy="199" r="8.5" fill={skin.base} />
            </g>
          )}

          {(!hasCustomRightProp || config.accessory === 'threeCats' || config.accessory === 'gundamModel') && (
            <>
              <path
                d={isMuscular ? 'M170 140 C184 160 182 184 168 196' : 'M160 142 C174 162 174 184 162 196'}
                fill="none"
                stroke={primary.main}
                strokeWidth={armWidth}
                strokeLinecap="round"
              />
              <circle cx={isMuscular ? 167 : 161} cy="198" r="8.5" fill={skin.base} />
            </>
          )}
        </g>

        {/* Three Cute Cats sitting around feet (Tiến Duy: 1 orange cat, 1 grey tabby cat, 1 grey British Longhair cat) */}
        {(config.petCompanion === 'threeCats' ||
          (config.accessory === 'threeCats' &&
            (!config.petCompanion || config.petCompanion === 'none'))) && (
          <g>
            {/* Cat 1 (Left): Ginger / Orange Cat (Mèo cam) */}
            <g transform="translate(36, 212)">
              <ellipse cx="22" cy="43" rx="13.5" ry="3.4" fill="#6B5144" fillOpacity="0.15" />
              {/* Ginger tail */}
              <path d="M11 36 Q1 28 5 17" fill="none" stroke="#F59E0B" strokeWidth="4.4" strokeLinecap="round" />
              <path d="M11 36 Q1 28 5 17" fill="none" stroke="#D97706" strokeWidth="4.4" strokeDasharray="3 3" strokeLinecap="round" />
              {/* Body + cream chest & paws */}
              <ellipse cx="22" cy="31" rx="11" ry="11.5" fill="#F59E0B" stroke="#D97706" strokeWidth="1.1" />
              <ellipse cx="22" cy="33" rx="5.2" ry="7" fill="#FEF3C7" />
              <ellipse cx="17.5" cy="41.5" rx="3.2" ry="2.1" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.8" />
              <ellipse cx="26.5" cy="41.5" rx="3.2" ry="2.1" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.8" />
              {/* Burgundy collar */}
              <path d="M14.5 23 Q22 25.8 29.5 23" fill="none" stroke="#9E3545" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="22" cy="26" r="1.9" fill="#E2C78E" />
              {/* Ears */}
              <polygon points="13.5,12 15,2.5 20.5,9" fill="#F59E0B" stroke="#D97706" strokeWidth="1" strokeLinejoin="round" />
              <polygon points="23.5,9 29,2.5 30.5,12" fill="#F59E0B" stroke="#D97706" strokeWidth="1" strokeLinejoin="round" />
              <polygon points="15.2,10.5 16,5 19.2,9" fill="#F9A8D4" />
              <polygon points="24.8,9 28,5 28.8,10.5" fill="#F9A8D4" />
              {/* Head + ginger forehead stripes */}
              <circle cx="22" cy="15.5" r="9.2" fill="#F59E0B" stroke="#D97706" strokeWidth="1.1" />
              <path d="M22 7 L22 10.2 M19.5 7.6 L20.2 10.3 M24.5 7.6 L23.8 10.3" stroke="#B45309" strokeWidth="1.1" strokeLinecap="round" />
              <circle cx="18.6" cy="15.2" r="1.45" fill="#1E1B18" />
              <circle cx="25.4" cy="15.2" r="1.45" fill="#1E1B18" />
              <circle cx="19.1" cy="14.6" r="0.48" fill="#FFFFFF" />
              <circle cx="25.9" cy="14.6" r="0.48" fill="#FFFFFF" />
              <ellipse cx="22" cy="18.2" rx="4.2" ry="2.8" fill="#FEF3C7" />
              <polygon points="20.9,17.2 23.1,17.2 22,18.6" fill="#F472B6" />
              <g stroke="#92400E" strokeWidth="0.75" strokeLinecap="round" opacity="0.75">
                <line x1="11" y1="16.5" x2="15.8" y2="17" />
                <line x1="11" y1="18.8" x2="15.8" y2="18.5" />
                <line x1="28.2" y1="17" x2="33" y2="16.5" />
                <line x1="28.2" y1="18.5" x2="33" y2="18.8" />
              </g>
            </g>

            {/* Cat 2 (Center-front): Grey Tabby Cat (Mèo mướp màu xám) */}
            <g transform="translate(99, 224)">
              <ellipse cx="21" cy="36" rx="11.5" ry="2.9" fill="#6B5144" fillOpacity="0.16" />
              {/* Ringed grey tabby tail */}
              <path d="M29.5 29.5 Q37.5 23 34.5 16" fill="none" stroke="#94A3B8" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M29.5 29.5 Q37.5 23 34.5 16" fill="none" stroke="#475569" strokeWidth="3.2" strokeDasharray="2.6 2.6" strokeLinecap="round" />
              {/* Silver-grey body + darker slate tabby flank stripes + light-grey chest */}
              <ellipse cx="21" cy="25" rx="9.8" ry="9.5" fill="#94A3B8" stroke="#64748B" strokeWidth="1" />
              <ellipse cx="21" cy="26.5" rx="4.6" ry="5.6" fill="#E2E8F0" />
              <path d="M12.5 23 L16 24 M12 26.5 L15.8 27.2 M26 24 L29.5 23 M26.2 27.2 L30 26.5" stroke="#475569" strokeWidth="1.2" strokeLinecap="round" />
              <ellipse cx="17" cy="33.5" rx="2.8" ry="1.9" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.7" />
              <ellipse cx="25" cy="33.5" rx="2.8" ry="1.9" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.7" />
              {/* Forest-green collar */}
              <path d="M14.5 18.5 Q21 21 27.5 18.5" fill="none" stroke="#234D3C" strokeWidth="2.2" strokeLinecap="round" />
              {/* Pointed grey tabby ears */}
              <polygon points="13.5,9.5 15,1.5 19.5,6.8" fill="#94A3B8" stroke="#475569" strokeWidth="0.9" strokeLinejoin="round" />
              <polygon points="22.5,6.8 27,1.5 28.5,9.5" fill="#94A3B8" stroke="#475569" strokeWidth="0.9" strokeLinejoin="round" />
              <polygon points="15,8 15.6,3.5 18.2,6.8" fill="#F9A8D4" />
              <polygon points="23.8,6.8 26.4,3.5 27,8" fill="#F9A8D4" />
              {/* Grey tabby head + distinct "M" forehead markings & cheek ticks */}
              <circle cx="21" cy="12" r="8" fill="#94A3B8" stroke="#475569" strokeWidth="1" />
              <path d="M21 5 L21 8.3 M18.6 5.5 L19.3 8.4 M23.4 5.5 L22.7 8.4" stroke="#334155" strokeWidth="1.15" strokeLinecap="round" />
              <path d="M13.5 12.2 L15.4 12.6 M28.5 12.2 L26.6 12.6" stroke="#334155" strokeWidth="1" strokeLinecap="round" />
              <circle cx="18" cy="11.6" r="1.3" fill="#1E1B18" />
              <circle cx="24" cy="11.6" r="1.3" fill="#1E1B18" />
              <circle cx="18.4" cy="11.1" r="0.45" fill="#FFFFFF" />
              <circle cx="24.4" cy="11.1" r="0.45" fill="#FFFFFF" />
              <polygon points="20,13.5 22,13.5 21,14.7" fill="#F472B6" />
              <g stroke="#334155" strokeWidth="0.7" strokeLinecap="round" opacity="0.7">
                <line x1="11.2" y1="13" x2="15.5" y2="13.5" />
                <line x1="11.2" y1="14.9" x2="15.5" y2="14.7" />
                <line x1="26.5" y1="13.5" x2="30.8" y2="13" />
                <line x1="26.5" y1="14.7" x2="30.8" y2="14.9" />
              </g>
            </g>

            {/* Cat 3 (Right): Fluffy Grey British Longhair (Mèo Anh lông dài màu xám) */}
            <g transform="translate(152, 210)">
              <ellipse cx="25" cy="45" rx="16" ry="3.8" fill="#6B5144" fillOpacity="0.16" />
              {/* Extra-fluffy blue-grey longhair plume tail */}
              <path d="M33 36 C45 34 49 23 44 14 C40 12 37 16 38 21 C38 26 35 30 32 32 Z" fill="#64748B" stroke="#475569" strokeWidth="1" />
              <circle cx="43.5" cy="18" r="4.2" fill="#7B8AA0" />
              <circle cx="42" cy="24.5" r="4.5" fill="#64748B" />
              {/* Plush fluffy blue-grey body */}
              <ellipse cx="24" cy="32" rx="13" ry="12" fill="#64748B" stroke="#475569" strokeWidth="1.1" />
              {/* Fluffy longhair scalloped mane / chest ruff */}
              <path
                d="M12 24 C11 28 13.5 31.5 16.5 30.5 C17.5 34 21 35.5 24 33.5 C27 35.5 30.5 34 31.5 30.5 C34.5 31.5 37 28 36 24 Z"
                fill="#94A3B8"
                stroke="#64748B"
                strokeWidth="0.9"
              />
              {/* Fluffy grey paws */}
              <ellipse cx="18" cy="42.5" rx="4" ry="2.5" fill="#7B8AA0" stroke="#475569" strokeWidth="0.9" />
              <ellipse cx="30" cy="42.5" rx="4" ry="2.5" fill="#7B8AA0" stroke="#475569" strokeWidth="0.9" />
              {/* Champagne-gold collar */}
              <path d="M15 23.5 Q24 26.5 33 23.5" fill="none" stroke="#C7A66B" strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="24" cy="26.8" r="1.9" fill="#9E3545" />
              {/* Smaller rounded British-breed ears */}
              <path d="M13 12 C12.5 5 16.5 3.5 20.5 8.5 Z" fill="#64748B" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M27.5 8.5 C31.5 3.5 35.5 5 35 12 Z" fill="#64748B" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M14.5 10.5 C14.5 6.8 16.8 6 19 8.5 Z" fill="#F9A8D4" />
              <path d="M29 8.5 C31.2 6 33.5 6.8 33.5 10.5 Z" fill="#F9A8D4" />
              {/* Fluffy wide-cheeked British Longhair head (uniform blue-grey, no stripes) */}
              <circle cx="14.5" cy="17.5" r="5" fill="#7B8AA0" />
              <circle cx="33.5" cy="17.5" r="5" fill="#7B8AA0" />
              <ellipse cx="24" cy="15.5" rx="10.8" ry="9.4" fill="#64748B" stroke="#475569" strokeWidth="1.1" />
              {/* Plush round cheek tufts */}
              <ellipse cx="19" cy="18.2" rx="4.2" ry="3.1" fill="#7B8AA0" />
              <ellipse cx="29" cy="18.2" rx="4.2" ry="3.1" fill="#7B8AA0" />
              {/* Signature big round golden-amber British cat eyes */}
              <circle cx="19.6" cy="14.8" r="2.2" fill="#F59E0B" stroke="#B45309" strokeWidth="0.6" />
              <circle cx="28.4" cy="14.8" r="2.2" fill="#F59E0B" stroke="#B45309" strokeWidth="0.6" />
              <circle cx="19.6" cy="14.8" r="1.2" fill="#0F172A" />
              <circle cx="28.4" cy="14.8" r="1.2" fill="#0F172A" />
              <circle cx="20.2" cy="14.1" r="0.55" fill="#FFFFFF" />
              <circle cx="29" cy="14.1" r="0.55" fill="#FFFFFF" />
              {/* Tiny nose & soft whiskers */}
              <polygon points="22.8,17.3 25.2,17.3 24,18.7" fill="#334155" />
              <path d="M22.2 19.6 Q24 20.8 25.8 19.6" fill="none" stroke="#1E293B" strokeWidth="1" strokeLinecap="round" />
              <g stroke="#CBD5E1" strokeWidth="0.8" strokeLinecap="round">
                <line x1="10" y1="16.8" x2="15.5" y2="17.3" />
                <line x1="10" y1="19" x2="15.5" y2="18.7" />
                <line x1="32.5" y1="17.3" x2="38" y2="16.8" />
                <line x1="32.5" y1="18.7" x2="38" y2="19" />
              </g>
            </g>
          </g>
        )}
        {/* Pet Companions: 1 White Tabby Cat (Đình Duy), 2 White Cats (Xuân Quang), 2 Corgis (Phương Giang), 2 Black + 1 Yellow Dogs (Trường Vũ) */}
        {config.petCompanion === 'whiteTabbyCat' && (
          <g transform="translate(154, 210)">
            {/* Ground shadow */}
            <ellipse cx="24" cy="45" rx="14.5" ry="3.6" fill="#6B5144" fillOpacity="0.15" />
            {/* Ringed / striped tabby tail */}
            <path
              d="M33 36 Q44 27 40 16"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M33 36 Q44 27 40 16"
              fill="none"
              stroke="#64748B"
              strokeWidth="4.6"
              strokeDasharray="3.2 3.2"
              strokeLinecap="round"
            />
            <path
              d="M33 36 Q44 27 40 16"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="1"
              strokeLinecap="round"
            />
            {/* Crisp white sitting body + subtle silver-grey tabby saddle & flank stripes */}
            <ellipse cx="23" cy="32" rx="11.5" ry="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
            <path
              d="M25 22 Q33 26 32.5 36 Q28 38 25.5 34 Q27 27 23 22 Z"
              fill="#94A3B8"
              fillOpacity="0.85"
            />
            <path
              d="M28 26.5 L33.5 27.5 M28.5 31 L33.8 32 M27.5 35 L32 36"
              stroke="#475569"
              strokeWidth="1.3"
              strokeLinecap="round"
            />
            {/* Tucked white front paws */}
            <ellipse cx="18" cy="42.5" rx="3.5" ry="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
            <ellipse cx="28" cy="42.5" rx="3.5" ry="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
            {/* Warm burgundy collar & gold bell */}
            <path d="M15 24 Q23 27 31 24" fill="none" stroke="#9E3545" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="23" cy="27.3" r="2" fill="#E2C78E" stroke="#A5854D" strokeWidth="0.7" />
            {/* Grey-tabby tipped pointed ears + pink inner ears */}
            <polygon points="14,13 15.5,2.5 21.5,9.5" fill="#94A3B8" stroke="#64748B" strokeWidth="1.1" strokeLinejoin="round" />
            <polygon points="24.5,9.5 30.5,2.5 32,13" fill="#94A3B8" stroke="#64748B" strokeWidth="1.1" strokeLinejoin="round" />
            <polygon points="15.8,11 16.5,5.2 20,9.2" fill="#F9A8D4" />
            <polygon points="26,9.2 29.5,5.2 30.2,11" fill="#F9A8D4" />
            {/* White head with classic tabby cap & forehead "M" markings */}
            <circle cx="23" cy="16" r="9.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
            <path
              d="M14.2 13.5 C15.8 7.6 30.2 7.6 31.8 13.5 C28.5 11.4 25.5 11.5 23 13.2 C20.5 11.5 17.5 11.4 14.2 13.5 Z"
              fill="#94A3B8"
            />
            {/* Forehead tabby "M" stripes & cheek tabby ticks */}
            <path
              d="M23 7.6 L23 11.2 M20.2 8.2 L21 11.3 M25.8 8.2 L25 11.3"
              stroke="#475569"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M14.2 15.6 L16.2 16 M31.8 15.6 L29.8 16"
              stroke="#64748B"
              strokeWidth="1"
              strokeLinecap="round"
            />
            {/* Expressive dark eyes + white catchlights */}
            <circle cx="19.4" cy="16" r="1.5" fill="#1E1B18" />
            <circle cx="26.6" cy="16" r="1.5" fill="#1E1B18" />
            <circle cx="19.9" cy="15.4" r="0.5" fill="#FFFFFF" />
            <circle cx="27.1" cy="15.4" r="0.5" fill="#FFFFFF" />
            {/* Soft blush, pink nose & cute whiskers */}
            <ellipse cx="17" cy="18.8" rx="1.7" ry="1" fill="#FBCFE8" />
            <ellipse cx="29" cy="18.8" rx="1.7" ry="1" fill="#FBCFE8" />
            <polygon points="21.8,18.2 24.2,18.2 23,19.7" fill="#F472B6" />
            <g stroke="#94A3B8" strokeWidth="0.8" strokeLinecap="round">
              <line x1="11" y1="17.5" x2="16" y2="18" />
              <line x1="11" y1="19.8" x2="16" y2="19.5" />
              <line x1="30" y1="18" x2="35" y2="17.5" />
              <line x1="30" y1="19.5" x2="35" y2="19.8" />
            </g>
          </g>
        )}

        {config.petCompanion === 'whiteTabbyAndCowCat' && (
          <g>
            {/* Left: 1 White Tabby Cat (Mèo mướp trắng) */}
            <g transform="translate(34, 212)">
              <ellipse cx="24" cy="43" rx="14" ry="3.5" fill="#6B5144" fillOpacity="0.14" />
              {/* Ringed grey-and-white tabby tail */}
              <path d="M12 36 Q1 29 5 18" fill="none" stroke="#FFFFFF" strokeWidth="4.6" strokeLinecap="round" />
              <path
                d="M12 36 Q1 29 5 18"
                fill="none"
                stroke="#64748B"
                strokeWidth="4.6"
                strokeDasharray="3.2 3.2"
                strokeLinecap="round"
              />
              <path d="M12 36 Q1 29 5 18" fill="none" stroke="#CBD5E1" strokeWidth="1" strokeLinecap="round" />
              {/* White sitting body + grey tabby flank saddle & stripes */}
              <ellipse cx="24" cy="31" rx="11.5" ry="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <path
                d="M13 28 Q16 22 22 22 Q18 28 19.5 34 Q15 37 13 28 Z"
                fill="#94A3B8"
                fillOpacity="0.88"
              />
              <path
                d="M13.5 26.5 L18.5 27.5 M13 30.5 L18 31.2 M14.5 34.5 L19 35"
                stroke="#475569"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              {/* Tucked white paws */}
              <ellipse cx="19" cy="41.5" rx="3.4" ry="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <ellipse cx="29" cy="41.5" rx="3.4" ry="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              {/* Forest-green collar & gold bell */}
              <path d="M16 23 Q24 26 32 23" fill="none" stroke="#234D3C" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="24" cy="26.5" r="2.1" fill="#E2C78E" stroke="#A5854D" strokeWidth="0.7" />
              {/* Grey-tabby ears + pink interiors */}
              <polygon points="15,12 16.5,2 22.5,9" fill="#94A3B8" stroke="#64748B" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="25.5,9 31.5,2 33,12" fill="#94A3B8" stroke="#64748B" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="16.8,10.5 17.5,4.8 21,9" fill="#F9A8D4" />
              <polygon points="27,9 30.5,4.8 31.2,10.5" fill="#F9A8D4" />
              {/* White head + silver-grey tabby cap & "M" forehead stripes */}
              <circle cx="24" cy="15.5" r="9.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <path
                d="M15.2 13 C16.8 7.1 31.2 7.1 32.8 13 C29.5 10.9 26.5 11 24 12.7 C21.5 11 18.5 10.9 15.2 13 Z"
                fill="#94A3B8"
              />
              <path
                d="M24 7.1 L24 10.7 M21.2 7.7 L22 10.8 M26.8 7.7 L26 10.8"
                stroke="#475569"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
              <circle cx="20.4" cy="15" r="1.5" fill="#1E1B18" />
              <circle cx="27.6" cy="15" r="1.5" fill="#1E1B18" />
              <circle cx="20.9" cy="14.4" r="0.5" fill="#FFFFFF" />
              <circle cx="28.1" cy="14.4" r="0.5" fill="#FFFFFF" />
              <ellipse cx="18" cy="17.8" rx="1.8" ry="1" fill="#FBCFE8" />
              <ellipse cx="30" cy="17.8" rx="1.8" ry="1" fill="#FBCFE8" />
              <polygon points="22.8,17.2 25.2,17.2 24,18.7" fill="#F472B6" />
              <g stroke="#94A3B8" strokeWidth="0.8" strokeLinecap="round">
                <line x1="12" y1="16.5" x2="17" y2="17" />
                <line x1="12" y1="18.8" x2="17" y2="18.5" />
                <line x1="31" y1="17" x2="36" y2="16.5" />
                <line x1="31" y1="18.5" x2="36" y2="18.8" />
              </g>
            </g>

            {/* Right: 1 Cow-Print Cat (Mèo bò sữa) */}
            <g transform="translate(156, 214)">
              <ellipse cx="22" cy="41" rx="13.5" ry="3.4" fill="#6B5144" fillOpacity="0.14" />
              {/* White tail with black cow patches */}
              <path d="M32 34 Q42 27 38 16" fill="none" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
              <path
                d="M32 34 Q42 27 38 16"
                fill="none"
                stroke="#1E242B"
                strokeWidth="4.4"
                strokeDasharray="4.2 3.8"
                strokeLinecap="round"
              />
              <path d="M32 34 Q42 27 38 16" fill="none" stroke="#CBD5E1" strokeWidth="1" strokeLinecap="round" />
              {/* White sitting body + distinct black cow spots */}
              <ellipse cx="21" cy="29.5" rx="11" ry="11.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <ellipse cx="27" cy="30" rx="4.2" ry="5.4" transform="rotate(-14 27 30)" fill="#1E242B" />
              <circle cx="14" cy="33" r="3.4" fill="#1E242B" />
              <circle cx="20.5" cy="27.5" r="2.1" fill="#1E242B" />
              {/* Tucked white paws */}
              <ellipse cx="16.5" cy="39.5" rx="3.2" ry="2.1" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <ellipse cx="25.5" cy="39.5" rx="3.2" ry="2.1" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              {/* Burgundy collar & gold bell */}
              <path d="M13.5 22 Q21 25 28.5 22" fill="none" stroke="#9E3545" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="21" cy="25.3" r="2" fill="#E2C78E" stroke="#A5854D" strokeWidth="0.7" />
              {/* Asymmetric cow-cat ears: left black ear, right white ear */}
              <polygon points="12.5,11.5 14,2 19.5,8.5" fill="#1E242B" stroke="#0F172A" strokeWidth="1" strokeLinejoin="round" />
              <polygon points="22.5,8.5 28,2 29.5,11.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="14.2,10 15,4.6 18.2,8.5" fill="#F9A8D4" />
              <polygon points="23.8,8.5 27,4.6 27.8,10" fill="#F9A8D4" />
              {/* White head + black asymmetric brow/head cow patch */}
              <circle cx="21" cy="15" r="9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <path
                d="M12.2 14.5 C12.4 8.5 18.4 6 22 7.1 C21.8 10.6 18.6 13.5 12.2 14.5 Z"
                fill="#1E242B"
              />
              <circle cx="27.2" cy="11.5" r="2.2" fill="#1E242B" />
              {/* Cute bright eyes */}
              <circle cx="17.6" cy="14.8" r="1.45" fill="#1E1B18" />
              <circle cx="24.4" cy="14.8" r="1.45" fill="#1E1B18" />
              <circle cx="18.1" cy="14.2" r="0.48" fill="#FFFFFF" />
              <circle cx="24.9" cy="14.2" r="0.48" fill="#FFFFFF" />
              <ellipse cx="15.5" cy="17.2" rx="1.7" ry="1" fill="#FBCFE8" />
              <ellipse cx="26.5" cy="17.2" rx="1.7" ry="1" fill="#FBCFE8" />
              <polygon points="19.9,16.6 22.1,16.6 21,18" fill="#F472B6" />
              <g stroke="#94A3B8" strokeWidth="0.8" strokeLinecap="round">
                <line x1="9.5" y1="16" x2="14.5" y2="16.5" />
                <line x1="9.5" y1="18.2" x2="14.5" y2="18" />
                <line x1="27.5" y1="16.5" x2="32.5" y2="16" />
                <line x1="27.5" y1="18" x2="32.5" y2="18.2" />
              </g>
            </g>
          </g>
        )}

        {config.petCompanion === 'twoWhiteCats' && (
          <g>
            {/* Left White Cat */}
            <g transform="translate(34, 212)">
              {/* Ground shadow */}
              <ellipse cx="24" cy="43" rx="14" ry="3.5" fill="#6B5144" fillOpacity="0.14" />
              {/* Curled fluffy white tail */}
              <path
                d="M12 36 Q1 29 5 18"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4.6"
                strokeLinecap="round"
              />
              <path
                d="M12 36 Q1 29 5 18"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              {/* Plump sitting body */}
              <ellipse cx="24" cy="31" rx="11.5" ry="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              {/* Tucked front paws */}
              <ellipse cx="19" cy="41.5" rx="3.4" ry="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <ellipse cx="29" cy="41.5" rx="3.4" ry="2.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              {/* Festive collar & gold bell */}
              <path d="M16 23 Q24 26 32 23" fill="none" stroke="#9E3545" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="24" cy="26.5" r="2.1" fill="#E2C78E" stroke="#A5854D" strokeWidth="0.7" />
              {/* Ears */}
              <polygon points="15,12 16.5,2 22.5,9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="25.5,9 31.5,2 33,12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="16.8,10.5 17.5,4.8 21,9" fill="#F9A8D4" />
              <polygon points="27,9 30.5,4.8 31.2,10.5" fill="#F9A8D4" />
              {/* Head + Black forehead bangs (mái đầu màu đen) */}
              <circle cx="24" cy="15.5" r="9.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <path
                d="M15 13 C16.5 6.8 31.5 6.8 33 13 C29.5 10.6 26.2 10.8 24 12.6 C21.8 10.8 18.5 10.6 15 13 Z"
                fill="#1E242B"
              />
              {/* Eyes + sparkles */}
              <circle cx="20.4" cy="15" r="1.5" fill="#1E1B18" />
              <circle cx="27.6" cy="15" r="1.5" fill="#1E1B18" />
              <circle cx="20.9" cy="14.4" r="0.5" fill="#FFFFFF" />
              <circle cx="28.1" cy="14.4" r="0.5" fill="#FFFFFF" />
              {/* Cheek blush & pink nose & whiskers */}
              <ellipse cx="18" cy="17.8" rx="1.8" ry="1" fill="#FBCFE8" />
              <ellipse cx="30" cy="17.8" rx="1.8" ry="1" fill="#FBCFE8" />
              <polygon points="22.8,17.2 25.2,17.2 24,18.7" fill="#F472B6" />
              <g stroke="#94A3B8" strokeWidth="0.8" strokeLinecap="round">
                <line x1="12" y1="16.5" x2="17" y2="17" />
                <line x1="12" y1="18.8" x2="17" y2="18.5" />
                <line x1="31" y1="17" x2="36" y2="16.5" />
                <line x1="31" y1="18.5" x2="36" y2="18.8" />
              </g>
            </g>

            {/* Right White Cat */}
            <g transform="translate(156, 214)">
              <ellipse cx="22" cy="41" rx="13.5" ry="3.4" fill="#6B5144" fillOpacity="0.14" />
              <path
                d="M32 34 Q42 27 38 16"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              <path
                d="M32 34 Q42 27 38 16"
                fill="none"
                stroke="#CBD5E1"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <ellipse cx="21" cy="29.5" rx="11" ry="11.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              <ellipse cx="16.5" cy="39.5" rx="3.2" ry="2.1" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <ellipse cx="25.5" cy="39.5" rx="3.2" ry="2.1" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
              <path d="M13.5 22 Q21 25 28.5 22" fill="none" stroke="#234D3C" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="21" cy="25.3" r="2" fill="#E2C78E" stroke="#A5854D" strokeWidth="0.7" />
              <polygon points="12.5,11.5 14,2 19.5,8.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="22.5,8.5 28,2 29.5,11.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="14.2,10 15,4.6 18.2,8.5" fill="#F9A8D4" />
              <polygon points="23.8,8.5 27,4.6 27.8,10" fill="#F9A8D4" />
              <circle cx="21" cy="15" r="9" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
              {/* Black forehead bangs (mái đầu màu đen) */}
              <path
                d="M12.5 12.6 C14 6.8 28 6.8 29.5 12.6 C26 10.3 23 10.5 21 12.2 C19 10.5 16 10.3 12.5 12.6 Z"
                fill="#1E242B"
              />
              {/* Happy curved smiling eyes */}
              <path d="M16.5 15 Q18 13 19.5 15" fill="none" stroke="#1E1B18" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M22.5 15 Q24 13 25.5 15" fill="none" stroke="#1E1B18" strokeWidth="1.4" strokeLinecap="round" />
              <ellipse cx="15.5" cy="17.2" rx="1.7" ry="1" fill="#FBCFE8" />
              <ellipse cx="26.5" cy="17.2" rx="1.7" ry="1" fill="#FBCFE8" />
              <polygon points="19.9,16.6 22.1,16.6 21,18" fill="#F472B6" />
              <g stroke="#94A3B8" strokeWidth="0.8" strokeLinecap="round">
                <line x1="9.5" y1="16" x2="14.5" y2="16.5" />
                <line x1="9.5" y1="18.2" x2="14.5" y2="18" />
                <line x1="27.5" y1="16.5" x2="32.5" y2="16" />
                <line x1="27.5" y1="18" x2="32.5" y2="18.2" />
              </g>
            </g>
          </g>
        )}

        {config.petCompanion === 'twoCorgis' && (
          <g>
            {/* Left Pembroke Corgi */}
            <g transform="translate(28, 212)">
              <ellipse cx="26" cy="43" rx="16" ry="3.6" fill="#6B5144" fillOpacity="0.15" />
              {/* Fluffy Corgi bobtail */}
              <circle cx="13" cy="34" r="3.6" fill="#FAF6EF" stroke="#D9822B" strokeWidth="1.2" />
              {/* Ginger torso + snowy white chest bib */}
              <ellipse cx="26" cy="31" rx="13" ry="11.5" fill="#D9822B" stroke="#B46218" strokeWidth="1.1" />
              <ellipse cx="27" cy="32.5" rx="7.2" ry="9" fill="#FFFFFF" />
              {/* Stubby white Corgi paws */}
              <ellipse cx="20.5" cy="41.5" rx="3.8" ry="2.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
              <ellipse cx="32" cy="41.5" rx="3.8" ry="2.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
              {/* Forest-green collar */}
              <path d="M17.5 23.5 Q26.5 26.5 35.5 23.5" fill="none" stroke="#234D3C" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="26.5" cy="26.8" r="2" fill="#E2C78E" />
              {/* Tall upright Corgi ears */}
              <path d="M15 14 L13 0.5 Q18 1 22.5 9.5 Z" fill="#D9822B" stroke="#B46218" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M29.5 9.5 Q34 1 39 0.5 L37 14 Z" fill="#D9822B" stroke="#B46218" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M15.8 11.8 L14.8 3.6 L20.5 9.5 Z" fill="#FBCFE8" />
              <path d="M31.5 9.5 L37.2 3.6 L36.2 11.8 Z" fill="#FBCFE8" />
              {/* Head + white forehead blaze & muzzle */}
              <ellipse cx="26" cy="15.5" rx="11" ry="9.5" fill="#E59842" stroke="#B46218" strokeWidth="1.1" />
              <path d="M24 6.5 L28 6.5 L27 14 L25 14 Z" fill="#FFFFFF" />
              <ellipse cx="26" cy="18.2" rx="6.5" ry="4.5" fill="#FFFFFF" />
              {/* Happy eyes + button nose + pink tongue */}
              <circle cx="21" cy="13.8" r="1.6" fill="#1E1B18" />
              <circle cx="31" cy="13.8" r="1.6" fill="#1E1B18" />
              <circle cx="21.5" cy="13.2" r="0.55" fill="#FFFFFF" />
              <circle cx="31.5" cy="13.2" r="0.55" fill="#FFFFFF" />
              <ellipse cx="26" cy="17.2" rx="2.1" ry="1.5" fill="#1E1B18" />
              <path d="M23.8 19.6 Q26 21 28.2 19.6" fill="none" stroke="#6B5144" strokeWidth="1.1" strokeLinecap="round" />
              <path d="M24.6 20 Q26 23.6 27.4 20 Z" fill="#F472B6" />
            </g>

            {/* Right Pembroke Corgi */}
            <g transform="translate(154, 214)">
              <ellipse cx="25" cy="41" rx="16" ry="3.5" fill="#6B5144" fillOpacity="0.15" />
              <circle cx="39" cy="32" r="3.5" fill="#FAF6EF" stroke="#D9822B" strokeWidth="1.2" />
              {/* Chubby ginger body + white belly */}
              <ellipse cx="25" cy="29.5" rx="13" ry="11" fill="#E59842" stroke="#B46218" strokeWidth="1.1" />
              <ellipse cx="23.5" cy="31" rx="7" ry="8.5" fill="#FFFFFF" />
              <ellipse cx="18.5" cy="39.5" rx="3.7" ry="2.4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
              <ellipse cx="30" cy="39.5" rx="3.7" ry="2.4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
              {/* Burgundy collar */}
              <path d="M16 22 Q24 25 32.5 22" fill="none" stroke="#9E3545" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="24" cy="25.2" r="2" fill="#E2C78E" />
              {/* Tall upright Corgi ears */}
              <path d="M13 13 L11 0 Q16 0.6 20.5 9 Z" fill="#D9822B" stroke="#B46218" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M27.5 9 Q32 0.6 37 0 L35 13 Z" fill="#D9822B" stroke="#B46218" strokeWidth="1.1" strokeLinejoin="round" />
              <path d="M13.8 11 L12.8 3.2 L18.5 9 Z" fill="#FBCFE8" />
              <path d="M29.5 9 L35.2 3.2 L34.2 11 Z" fill="#FBCFE8" />
              <ellipse cx="24" cy="14.8" rx="10.5" ry="9" fill="#E59842" stroke="#B46218" strokeWidth="1.1" />
              <path d="M22.2 6 L25.8 6 L25 13.5 L23 13.5 Z" fill="#FFFFFF" />
              <ellipse cx="24" cy="17.5" rx="6.2" ry="4.3" fill="#FFFFFF" />
              {/* Happy squint eyes + nose + tongue */}
              <path d="M18 13.6 Q19.6 11.8 21.2 13.6" fill="none" stroke="#1E1B18" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M26.8 13.6 Q28.4 11.8 30 13.6" fill="none" stroke="#1E1B18" strokeWidth="1.5" strokeLinecap="round" />
              <ellipse cx="24" cy="16.5" rx="2" ry="1.4" fill="#1E1B18" />
              <path d="M22 18.8 Q24 20.2 26 18.8" fill="none" stroke="#6B5144" strokeWidth="1.1" strokeLinecap="round" />
              <path d="M22.8 19.2 Q24 22.5 25.2 19.2 Z" fill="#F472B6" />
            </g>
          </g>
        )}

        {config.petCompanion === 'threeDogsBlackYellow' && (
          <g>
            {/* Dog 1 (Left): Black Puppy with Burgundy Collar */}
            <g transform="translate(34, 212)">
              <ellipse cx="24" cy="43" rx="14.5" ry="3.4" fill="#6B5144" fillOpacity="0.16" />
              {/* Wagging black tail */}
              <path d="M12 35 Q2 28 6 18" fill="none" stroke="#1F2937" strokeWidth="3.8" strokeLinecap="round" />
              {/* Body */}
              <ellipse cx="24" cy="31" rx="11.5" ry="11.5" fill="#1F2937" stroke="#0F172A" strokeWidth="1.1" />
              <ellipse cx="24" cy="33" rx="5.5" ry="7" fill="#374151" />
              <ellipse cx="19" cy="41.5" rx="3.4" ry="2.2" fill="#374151" />
              <ellipse cx="29" cy="41.5" rx="3.4" ry="2.2" fill="#374151" />
              {/* Burgundy collar + gold tag */}
              <path d="M16 23 Q24 26 32 23" fill="none" stroke="#9E3545" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="24" cy="26.3" r="1.9" fill="#E2C78E" />
              {/* Floppy ears */}
              <ellipse cx="14" cy="16" rx="3.5" ry="6.5" transform="rotate(14 14 16)" fill="#111827" />
              <ellipse cx="34" cy="16" rx="3.5" ry="6.5" transform="rotate(-14 34 16)" fill="#111827" />
              {/* Head + subtle warm-slate muzzle for crisp contrast */}
              <circle cx="24" cy="15.5" r="9.5" fill="#1F2937" stroke="#0F172A" strokeWidth="1.1" />
              <ellipse cx="24" cy="18.2" rx="5.2" ry="3.8" fill="#4B5563" />
              {/* Expressive eyes with bright catchlights */}
              <circle cx="20.3" cy="14" r="1.6" fill="#FAF6EF" />
              <circle cx="27.7" cy="14" r="1.6" fill="#FAF6EF" />
              <circle cx="20.3" cy="14.2" r="0.9" fill="#0F172A" />
              <circle cx="27.7" cy="14.2" r="0.9" fill="#0F172A" />
              <ellipse cx="24" cy="17.2" rx="1.8" ry="1.3" fill="#090D16" />
              <path d="M22.6 19.6 Q24 22.8 25.4 19.6 Z" fill="#F472B6" />
            </g>

            {/* Dog 2 (Center-front): Golden-Yellow Puppy */}
            <g transform="translate(99, 224)">
              <ellipse cx="21" cy="36" rx="12" ry="3" fill="#6B5144" fillOpacity="0.16" />
              <path d="M30 29 Q38 23 35 16" fill="none" stroke="#D97706" strokeWidth="3.2" strokeLinecap="round" />
              <ellipse cx="21" cy="25" rx="10" ry="9.5" fill="#F59E0B" stroke="#D97706" strokeWidth="1" />
              <ellipse cx="21" cy="26.5" rx="5" ry="6" fill="#FEF3C7" />
              <ellipse cx="17" cy="33.5" rx="2.9" ry="2" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.8" />
              <ellipse cx="25" cy="33.5" rx="2.9" ry="2" fill="#FEF3C7" stroke="#D97706" strokeWidth="0.8" />
              <path d="M14.5 18.5 Q21 21 27.5 18.5" fill="none" stroke="#234D3C" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="21" cy="21.3" r="1.6" fill="#E2C78E" />
              <ellipse cx="12.5" cy="12.5" rx="3" ry="5.5" transform="rotate(15 12.5 12.5)" fill="#CA8A04" />
              <ellipse cx="29.5" cy="12.5" rx="3" ry="5.5" transform="rotate(-15 29.5 12.5)" fill="#CA8A04" />
              <circle cx="21" cy="12" r="8.2" fill="#F59E0B" stroke="#D97706" strokeWidth="1" />
              <ellipse cx="21" cy="14.5" rx="4.5" ry="3.2" fill="#FEF3C7" />
              <circle cx="18" cy="11" r="1.35" fill="#1E1B18" />
              <circle cx="24" cy="11" r="1.35" fill="#1E1B18" />
              <circle cx="18.4" cy="10.5" r="0.45" fill="#FFFFFF" />
              <circle cx="24.4" cy="10.5" r="0.45" fill="#FFFFFF" />
              <ellipse cx="21" cy="13.6" rx="1.6" ry="1.1" fill="#1E1B18" />
              <path d="M19.8 15.6 Q21 18.2 22.2 15.6 Z" fill="#F472B6" />
            </g>

            {/* Dog 3 (Right): All-Black Floppy-Ear Puppy with Gold Collar */}
            <g transform="translate(154, 212)">
              <ellipse cx="23" cy="43" rx="14.5" ry="3.4" fill="#6B5144" fillOpacity="0.16" />
              <path d="M34 35 Q43 27 39 17" fill="none" stroke="#111827" strokeWidth="3.8" strokeLinecap="round" />
              <ellipse cx="23" cy="31" rx="11.5" ry="11.5" fill="#111827" stroke="#090D16" strokeWidth="1.1" />
              {/* Subtle all-black chest shading */}
              <ellipse cx="23" cy="32.5" rx="5" ry="6.5" fill="#1F2937" />
              <ellipse cx="18" cy="41.5" rx="3.4" ry="2.2" fill="#1F2937" stroke="#090D16" strokeWidth="0.7" />
              <ellipse cx="28" cy="41.5" rx="3.4" ry="2.2" fill="#1F2937" stroke="#090D16" strokeWidth="0.7" />
              {/* Champagne-gold collar */}
              <path d="M15 23 Q23 26 31 23" fill="none" stroke="#C7A66B" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="23" cy="26.3" r="1.9" fill="#9E3545" />
              {/* Floppy rounded puppy ears */}
              <ellipse cx="13" cy="16.5" rx="3.6" ry="6.7" transform="rotate(16 13 16.5)" fill="#090D16" />
              <ellipse cx="33" cy="16.5" rx="3.6" ry="6.7" transform="rotate(-16 33 16.5)" fill="#090D16" />
              {/* All-black puppy head + dark-charcoal snout */}
              <circle cx="23" cy="15.5" r="9.5" fill="#111827" stroke="#090D16" strokeWidth="1.1" />
              <ellipse cx="23" cy="18.2" rx="5" ry="3.7" fill="#27303F" />
              <circle cx="19.3" cy="14" r="1.6" fill="#FAF6EF" />
              <circle cx="26.7" cy="14" r="1.6" fill="#FAF6EF" />
              <circle cx="19.3" cy="14.2" r="0.9" fill="#090D16" />
              <circle cx="26.7" cy="14.2" r="0.9" fill="#090D16" />
              <ellipse cx="23" cy="17.2" rx="1.8" ry="1.3" fill="#05070B" />
              <path d="M21.6 19.6 Q23 22.8 24.4 19.6 Z" fill="#F472B6" />
            </g>
          </g>
        )}
        {/* RX-78-2 Gundam Model Figure at Feet (Văn Lâm) */}
        {config.accessory === 'gundamModel' && (
          <g transform="translate(154, 182)">
            {/* Shadow */}
            <ellipse cx="24" cy="69" rx="20" ry="4.5" fill="#6B5144" fillOpacity="0.18" />
            {/* Legs */}
            <rect x="13" y="45" width="8.5" height="19" rx="1.5" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
            <rect x="26.5" y="45" width="8.5" height="19" rx="1.5" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
            {/* Crimson Gundam feet */}
            <polygon points="10,64 22,64 21,69 9,69" fill="#DC2626" />
            <polygon points="26,64 38,64 39,69 27,69" fill="#DC2626" />
            {/* Crimson/white waist skirt */}
            <rect x="12" y="38" width="24" height="8" rx="1.5" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
            <rect x="21" y="38" width="6" height="8" fill="#DC2626" />
            {/* Blue armored torso + yellow vents */}
            <rect x="12" y="21" width="24" height="17" rx="2" fill="#2563EB" />
            <rect x="15" y="25" width="5" height="4" fill="#FACC15" />
            <rect x="28" y="25" width="5" height="4" fill="#FACC15" />
            <rect x="18" y="33" width="12" height="4" fill="#DC2626" />
            {/* White shoulder pauldrons & arms */}
            <rect x="4" y="20" width="8" height="10" rx="2" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
            <rect x="36" y="20" width="8" height="10" rx="2" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
            <rect x="5" y="30" width="6" height="12" rx="1.5" fill="#E2E8F0" />
            <rect x="37" y="30" width="6" height="12" rx="1.5" fill="#E2E8F0" />
            {/* Iconic red-and-white Gundam shield on left arm */}
            <polygon points="1,26 10,26 10,44 5.5,48 1,44" fill="#DC2626" stroke="#F8FAFC" strokeWidth="1.4" />
            <rect x="4" y="31" width="3" height="7" fill="#FACC15" />
            {/* White helmet head + yellow visor + gold V-fin */}
            <rect x="17" y="9" width="14" height="12" rx="3" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
            <rect x="22.5" y="6" width="3" height="5" fill="#DC2626" />
            <polygon points="24,10 10,2 14,9" fill="#FACC15" />
            <polygon points="24,10 38,2 34,9" fill="#FACC15" />
            <rect x="19" y="14" width="10" height="2.8" rx="1" fill="#FACC15" />
            <rect x="22" y="18" width="4" height="2" fill="#DC2626" />
          </g>
        )}
      </g>
    </svg>
  );
}
