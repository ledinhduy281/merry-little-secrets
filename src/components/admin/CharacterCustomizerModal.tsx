'use client';

import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import {
  ACCESSORY_OPTIONS,
  BACKDROP_OPTIONS,
  BACKDROP_PATTERN_OPTIONS,
  COLOR_OPTIONS,
  EYE_STYLE_OPTIONS,
  FOOTWEAR_OPTIONS,
  GENDER_STYLE_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  HAT_OPTIONS,
  IDLE_MOTION_OPTIONS,
  MOUTH_STYLE_OPTIONS,
  OUTFIT_STYLE_OPTIONS,
  PANTS_COLOR_OPTIONS,
  PET_COMPANION_OPTIONS,
  SKIN_OPTIONS,
  resolveEyeStyle,
  resolveMouthStyle,
  resolveVisibleIdleMotion,
} from '@/components/characters/options';
import { parseCharacterConfig } from '@/components/characters/presets';
import type {
  Accessory,
  BackdropPattern,
  BackdropTint,
  CharacterConfig,
  EyeStyle,
  FootwearStyle,
  HairColor,
  HairStyle,
  HatStyle,
  IdleMotion,
  MouthStyle,
  OutfitColor,
  OutfitStyle,
  PantsColor,
  PetCompanion,
  SkinTone,
} from '@/components/characters/types';
import type { PublicParticipantDto } from '@/server/queries';

interface CharacterCustomizerModalProps {
  participant: PublicParticipantDto;
  participantIndex: number;
  onClose: () => void;
  onSave: (participantId: string, fullName: string, config: CharacterConfig) => Promise<void>;
}

export function CharacterCustomizerModal({
  participant,
  participantIndex,
  onClose,
  onSave,
}: CharacterCustomizerModalProps) {
  const [fullName, setFullName] = useState(participant.fullName);
  const [config, setConfig] = useState<CharacterConfig>(() =>
    parseCharacterConfig(participant.characterConfigJson, participantIndex)
  );
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof CharacterConfig>(key: K, val: CharacterConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    await onSave(participant.id, fullName.trim(), config);
    setSaving(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="char-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="card-paper relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#C7A66B]/30 px-6 py-4">
          <div>
            <h3 id="char-modal-title" className="font-editorial text-xl font-semibold text-[#234D3C]">
              Customize Participant & Avatar
            </h3>
            <p className="text-xs text-[#6B5144]">
              Live animated preview on the left
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-2 text-[#6B5144] hover:bg-[#F3ECE0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-[280px_1fr]">
          {/* Live Animated Preview */}
          <div className="mls-animate flex flex-col items-center justify-center rounded-3xl border border-[#C7A66B]/35 bg-[#FAF6EF] p-5 text-center">
            <CharacterSvg config={config} size={200} playEntrance />
            <p className="font-handwritten mt-1 text-3xl font-bold text-[#9E3545]">
              {fullName || participant.fullName}
            </p>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#234D3C]/10 px-3 py-1 text-[11px] font-medium text-[#234D3C]">
              <Sparkles className="h-3 w-3" />
              <span>Live animated preview</span>
            </span>
          </div>

          {/* Modular Controls */}
          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[#2B2420]">
                Display name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[#C7A66B]/55 bg-white px-3.5 py-2 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectField
                label="Style"
                value={config.genderStyle ?? 'neutral'}
                onChange={(v) =>
                  update('genderStyle', v as 'masculine' | 'feminine' | 'neutral')
                }
                options={GENDER_STYLE_OPTIONS}
              />
              <SelectField
                label="Skin tone"
                value={config.skinTone}
                onChange={(v) => update('skinTone', v as SkinTone)}
                options={SKIN_OPTIONS}
              />
              <SelectField
                label="Hairstyle"
                value={config.hairStyle}
                onChange={(v) => update('hairStyle', v as HairStyle)}
                options={HAIR_STYLE_OPTIONS}
              />
              <SelectField
                label="Hair color"
                value={config.hairColor}
                onChange={(v) => update('hairColor', v as HairColor)}
                options={HAIR_COLOR_OPTIONS}
              />
              <SelectField
                label="Eyes"
                value={resolveEyeStyle(config)}
                onChange={(v) =>
                  setConfig((prev) => ({
                    ...prev,
                    eyeStyle: v as EyeStyle,
                    mouthStyle: resolveMouthStyle(prev),
                  }))
                }
                options={EYE_STYLE_OPTIONS}
              />
              <SelectField
                label="Mouth"
                value={resolveMouthStyle(config)}
                onChange={(v) =>
                  setConfig((prev) => ({
                    ...prev,
                    eyeStyle: resolveEyeStyle(prev),
                    mouthStyle: v as MouthStyle,
                  }))
                }
                options={MOUTH_STYLE_OPTIONS}
              />
              <SelectField
                label="Outfit"
                value={config.outfitStyle}
                onChange={(v) => update('outfitStyle', v as OutfitStyle)}
                options={OUTFIT_STYLE_OPTIONS}
              />
              <SelectField
                label="Primary color"
                value={config.outfitPrimary}
                onChange={(v) => update('outfitPrimary', v as OutfitColor)}
                options={COLOR_OPTIONS}
              />
              <SelectField
                label="Accent / scarf color"
                value={config.outfitAccent}
                onChange={(v) => update('outfitAccent', v as OutfitColor)}
                options={COLOR_OPTIONS}
              />
              <SelectField
                label="Footwear"
                value={config.footwear ?? 'boots'}
                onChange={(v) => update('footwear', v as FootwearStyle)}
                options={FOOTWEAR_OPTIONS}
              />
              <SelectField
                label="Pants color"
                value={config.pantsColor ?? 'charcoal'}
                onChange={(v) => update('pantsColor', v as PantsColor)}
                options={PANTS_COLOR_OPTIONS}
              />
              <SelectField
                label="Headwear"
                value={config.hat}
                onChange={(v) => update('hat', v as HatStyle)}
                options={HAT_OPTIONS}
              />
              <SelectField
                label="Accessory"
                value={config.accessory}
                onChange={(v) => update('accessory', v as Accessory)}
                options={ACCESSORY_OPTIONS}
              />
              <SelectField
                label="Idle motion"
                value={resolveVisibleIdleMotion(config.idleMotion)}
                onChange={(v) => update('idleMotion', v as IdleMotion)}
                options={IDLE_MOTION_OPTIONS}
              />
              <SelectField
                label="Backdrop tint"
                value={config.backdropTint}
                onChange={(v) => update('backdropTint', v as BackdropTint)}
                options={BACKDROP_OPTIONS}
              />
              <SelectField
                label="Backdrop pattern"
                value={config.backdropPattern ?? 'sparkles'}
                onChange={(v) => update('backdropPattern', v as BackdropPattern)}
                options={BACKDROP_PATTERN_OPTIONS}
              />
              <div className="sm:col-span-2">
                <SelectField
                  label="Pet companion"
                  value={config.petCompanion ?? 'none'}
                  onChange={(v) => update('petCompanion', v as PetCompanion)}
                  options={PET_COMPANION_OPTIONS}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1 sm:grid-cols-4">
              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.scarfVisible)}
                  onChange={(e) => update('scarfVisible', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Cozy scarf</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={
                    Boolean(config.hasGlasses) &&
                    config.glassesStyle !== 'tintedSunglasses'
                  }
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hasGlasses: e.target.checked,
                      glassesStyle: e.target.checked ? 'round' : prev.glassesStyle,
                    }))
                  }
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Round glasses</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={
                    Boolean(config.hasGlasses) &&
                    config.glassesStyle === 'tintedSunglasses'
                  }
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      hasGlasses: e.target.checked,
                      glassesStyle: e.target.checked ? 'tintedSunglasses' : 'round',
                    }))
                  }
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Tinted shades</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasEarring)}
                  onChange={(e) => update('hasEarring', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Stud earring</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={config.bodyBuild === 'muscular'}
                  onChange={(e) =>
                    update('bodyBuild', e.target.checked ? 'muscular' : 'regular')
                  }
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Muscular build</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasFreckles)}
                  onChange={(e) => update('hasFreckles', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Soft freckles</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.rosyCheeks)}
                  onChange={(e) => update('rosyCheeks', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Rosy cheeks</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasFestivePin)}
                  onChange={(e) => update('hasFestivePin', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Festive pin</span>
              </label>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#C7A66B]/25 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[#6B5144]/30 px-5 py-2 text-xs font-semibold text-[#6B5144]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#234D3C] px-6 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F] disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string; labelEn?: string }>;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#6B5144]">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-[#C7A66B]/55 bg-white px-3 py-2 text-xs text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.labelEn ?? opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
