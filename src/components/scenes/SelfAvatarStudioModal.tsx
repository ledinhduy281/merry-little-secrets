'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, FileCode2, Save, Sparkles, X } from 'lucide-react';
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
  localizeOptions,
  resolveEyeStyle,
  resolveMouthStyle,
  resolveVisibleIdleMotion,
} from '@/components/characters/options';
import { useLanguage } from '@/lib/i18n';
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
import { exportCharacterSvgFile, exportCharacterSvgToPng } from '@/lib/avatar-export';
import type { PublicParticipantDto } from '@/server/queries';

interface SelfAvatarStudioModalProps {
  participant: PublicParticipantDto;
  participantIndex: number;
  onClose: () => void;
  onSave: (config: CharacterConfig) => Promise<{ ok: boolean; error?: string }>;
}

export function SelfAvatarStudioModal({
  participant,
  participantIndex,
  onClose,
  onSave,
}: SelfAvatarStudioModalProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [config, setConfig] = useState<CharacterConfig>(() =>
    parseCharacterConfig(participant.characterConfigJson, participantIndex)
  );
  const [includeNameCard, setIncludeNameCard] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const update = <K extends keyof CharacterConfig>(key: K, val: CharacterConfig[K]) => {
    setStatusMsg(null);
    setConfig((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async () => {
    setStatusMsg(null);
    setSaving(true);
    const res = await onSave(config);
    setSaving(false);
    if (res.ok) {
      setStatusMsg({
        type: 'ok',
        text: isEn
          ? 'Saved your new avatar to the Community Board!'
          : 'Đã lưu hình đại diện mới của bạn trên Bảng thành viên!',
      });
    } else {
      setStatusMsg({
        type: 'err',
        text:
          res.error ??
          (isEn
            ? 'Could not save your avatar right now. Please try again!'
            : 'Chưa thể lưu hình đại diện lúc này. Bạn thử lại nhé!'),
      });
    }
  };

  const handleDownloadPng = async () => {
    if (!svgRef.current) return;
    setStatusMsg(null);
    setDownloading(true);
    try {
      await exportCharacterSvgToPng(svgRef.current, {
        participantName: participant.fullName,
        includeNameCard,
      });
      setStatusMsg({
        type: 'ok',
        text: isEn
          ? 'Downloaded your avatar (.PNG)!'
          : 'Đã tải ảnh đại diện (.PNG) về máy của bạn!',
      });
    } catch {
      setStatusMsg({
        type: 'err',
        text: isEn
          ? 'Could not export PNG on this browser — try Download SVG below!'
          : 'Không thể xuất ảnh PNG trên trình duyệt này — bạn thử nút Tải SVG bên dưới nhé!',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    exportCharacterSvgFile(svgRef.current, participant.fullName);
    setStatusMsg({
      type: 'ok',
      text: isEn ? 'Downloaded SVG avatar file!' : 'Đã tải file SVG hình đại diện về máy!',
    });
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="self-avatar-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="card-paper relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#C7A66B]/30 px-6 py-4">
          <div>
            <h3
              id="self-avatar-modal-title"
              className="font-editorial text-xl font-semibold text-[#234D3C]"
            >
              {isEn ? 'Customize & Download Your Avatar' : 'Tùy chỉnh & Tải ảnh đại diện của bạn'}
            </h3>
            <p className="text-xs text-[#6B5144]">
              {isEn
                ? `Design a festive avatar for ${participant.fullName} and download it as a keepsake!`
                : `Tạo phiên bản Giáng sinh thật hợp với ${participant.fullName} và tải ảnh làm kỷ niệm nhé!`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Đóng'}
            className="rounded-full p-2 text-[#6B5144] hover:bg-[#F3ECE0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-[300px_1fr]">
          {/* Left Preview + Download Actions */}
          <div className="flex flex-col items-center justify-between rounded-3xl border border-[#C7A66B]/35 bg-[#FAF6EF] p-5 text-center">
            <div className="mls-animate flex flex-col items-center">
              <CharacterSvg
                svgRef={svgRef}
                config={config}
                size={210}
                playEntrance
                label={isEn ? `${participant.fullName}'s avatar` : `Hình đại diện của ${participant.fullName}`}
              />
              <p className="font-handwritten mt-1 text-3xl font-bold text-[#9E3545]">
                {participant.fullName}
              </p>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#234D3C]/10 px-3 py-1 text-[11px] font-medium text-[#234D3C]">
                <Sparkles className="h-3 w-3" />
                <span>{isEn ? 'Live preview' : 'Xem trước trực tiếp'}</span>
              </span>
            </div>

            <div className="mt-5 w-full space-y-2.5 border-t border-[#C7A66B]/25 pt-4">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 text-xs font-medium text-[#6B5144]">
                <input
                  type="checkbox"
                  checked={includeNameCard}
                  onChange={(e) => setIncludeNameCard(e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Include name on PNG export' : 'Kèm tên trên ảnh PNG tải về'}</span>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] transition hover:bg-[#31644F] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>
                  {saving
                    ? isEn
                      ? 'Saving…'
                      : 'Đang lưu…'
                    : isEn
                    ? 'Save my avatar'
                    : 'Lưu hình đại diện của tôi'}
                </span>
              </button>

              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPng}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#9E3545] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] transition hover:bg-[#B5495A] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>
                  {downloading
                    ? isEn
                      ? 'Generating…'
                      : 'Đang tạo ảnh…'
                    : isEn
                    ? 'Download image (.PNG)'
                    : 'Tải ảnh về (.PNG)'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white px-4 py-2 text-[11px] font-semibold text-[#6B5144] transition hover:text-[#234D3C]"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>{isEn ? 'Download vector (.SVG)' : 'Tải bản vector (.SVG)'}</span>
              </button>

              {statusMsg && (
                <p
                  role="status"
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    statusMsg.type === 'ok'
                      ? 'bg-[#234D3C]/10 text-[#234D3C]'
                      : 'bg-[#9E3545]/10 text-[#9E3545]'
                  }`}
                >
                  {statusMsg.type === 'ok' && <Check className="mr-1 inline h-3.5 w-3.5" />}
                  {statusMsg.text}
                </p>
              )}
            </div>
          </div>

          {/* Right Modular Controls */}
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectField
                label={isEn ? 'Style' : 'Phong cách'}
                value={config.genderStyle ?? 'neutral'}
                onChange={(v) =>
                  update('genderStyle', v as 'masculine' | 'feminine' | 'neutral')
                }
                options={localizeOptions(GENDER_STYLE_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Skin tone' : 'Tông da'}
                value={config.skinTone}
                onChange={(v) => update('skinTone', v as SkinTone)}
                options={localizeOptions(SKIN_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Hairstyle' : 'Kiểu tóc'}
                value={config.hairStyle}
                onChange={(v) => update('hairStyle', v as HairStyle)}
                options={localizeOptions(HAIR_STYLE_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Hair color' : 'Màu tóc'}
                value={config.hairColor}
                onChange={(v) => update('hairColor', v as HairColor)}
                options={localizeOptions(HAIR_COLOR_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Eyes' : 'Kiểu mắt'}
                value={resolveEyeStyle(config)}
                onChange={(v) => {
                  setStatusMsg(null);
                  setConfig((prev) => ({
                    ...prev,
                    eyeStyle: v as EyeStyle,
                    mouthStyle: resolveMouthStyle(prev),
                  }));
                }}
                options={localizeOptions(EYE_STYLE_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Mouth' : 'Khuôn miệng'}
                value={resolveMouthStyle(config)}
                onChange={(v) => {
                  setStatusMsg(null);
                  setConfig((prev) => ({
                    ...prev,
                    eyeStyle: resolveEyeStyle(prev),
                    mouthStyle: v as MouthStyle,
                  }));
                }}
                options={localizeOptions(MOUTH_STYLE_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Outfit' : 'Trang phục'}
                value={config.outfitStyle}
                onChange={(v) => update('outfitStyle', v as OutfitStyle)}
                options={localizeOptions(OUTFIT_STYLE_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Primary color' : 'Màu áo chính'}
                value={config.outfitPrimary}
                onChange={(v) => update('outfitPrimary', v as OutfitColor)}
                options={localizeOptions(COLOR_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Accent / scarf color' : 'Màu điểm nhấn / khăn'}
                value={config.outfitAccent}
                onChange={(v) => update('outfitAccent', v as OutfitColor)}
                options={localizeOptions(COLOR_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Footwear' : 'Giày / Dép'}
                value={config.footwear ?? 'boots'}
                onChange={(v) => update('footwear', v as FootwearStyle)}
                options={localizeOptions(FOOTWEAR_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Pants color' : 'Màu quần'}
                value={config.pantsColor ?? 'charcoal'}
                onChange={(v) => update('pantsColor', v as PantsColor)}
                options={localizeOptions(PANTS_COLOR_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Headwear' : 'Mũ / Băng đô'}
                value={config.hat}
                onChange={(v) => update('hat', v as HatStyle)}
                options={localizeOptions(HAT_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Accessory' : 'Phụ kiện Giáng sinh'}
                value={config.accessory}
                onChange={(v) => update('accessory', v as Accessory)}
                options={localizeOptions(ACCESSORY_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Animation' : 'Chuyển động'}
                value={resolveVisibleIdleMotion(config.idleMotion)}
                onChange={(v) => update('idleMotion', v as IdleMotion)}
                options={localizeOptions(IDLE_MOTION_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Backdrop tint' : 'Nền vòng tròn'}
                value={config.backdropTint}
                onChange={(v) => update('backdropTint', v as BackdropTint)}
                options={localizeOptions(BACKDROP_OPTIONS, locale)}
              />
              <SelectField
                label={isEn ? 'Backdrop pattern' : 'Họa tiết nền'}
                value={config.backdropPattern ?? 'sparkles'}
                onChange={(v) => update('backdropPattern', v as BackdropPattern)}
                options={localizeOptions(BACKDROP_PATTERN_OPTIONS, locale)}
              />
              <div className="sm:col-span-2">
                <SelectField
                  label={isEn ? 'Pet companion' : 'Thú cưng đi cùng'}
                  value={config.petCompanion ?? 'none'}
                  onChange={(v) => update('petCompanion', v as PetCompanion)}
                  options={localizeOptions(PET_COMPANION_OPTIONS, locale)}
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
                <span>{isEn ? 'Cozy scarf' : 'Quàng khăn ấm'}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={
                    Boolean(config.hasGlasses) &&
                    config.glassesStyle !== 'tintedSunglasses'
                  }
                  onChange={(e) => {
                    setStatusMsg(null);
                    setConfig((prev) => ({
                      ...prev,
                      hasGlasses: e.target.checked,
                      glassesStyle: e.target.checked ? 'round' : prev.glassesStyle,
                    }));
                  }}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Round glasses' : 'Đeo kính tròn'}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={
                    Boolean(config.hasGlasses) &&
                    config.glassesStyle === 'tintedSunglasses'
                  }
                  onChange={(e) => {
                    setStatusMsg(null);
                    setConfig((prev) => ({
                      ...prev,
                      hasGlasses: e.target.checked,
                      glassesStyle: e.target.checked ? 'tintedSunglasses' : 'round',
                    }));
                  }}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Tinted shades' : 'Kính râm mờ'}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasEarring)}
                  onChange={(e) => update('hasEarring', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Earring' : 'Đeo khuyên tai'}</span>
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
                <span>{isEn ? 'Muscular build' : 'Dáng cơ bắp'}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasFreckles)}
                  onChange={(e) => update('hasFreckles', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Light freckles' : 'Tàn nhang nhẹ'}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.rosyCheeks)}
                  onChange={(e) => update('rosyCheeks', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Rosy cheeks' : 'Má hồng rạng rỡ'}</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasFestivePin)}
                  onChange={(e) => update('hasFestivePin', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>{isEn ? 'Festive pin' : 'Ghim cài Noel'}</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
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
  options: Array<{ value: string; label: string }>;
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
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
