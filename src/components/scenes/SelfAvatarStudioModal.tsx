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
        text: 'Đã lưu hình đại diện mới của bạn trên Bảng thành viên!',
      });
    } else {
      setStatusMsg({
        type: 'err',
        text: res.error ?? 'Chưa thể lưu hình đại diện lúc này. Bạn thử lại nhé!',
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
        text: 'Đã tải ảnh đại diện (.PNG) về máy của bạn!',
      });
    } catch {
      setStatusMsg({
        type: 'err',
        text: 'Không thể xuất ảnh PNG trên trình duyệt này — bạn thử nút Tải SVG bên dưới nhé!',
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    exportCharacterSvgFile(svgRef.current, participant.fullName);
    setStatusMsg({ type: 'ok', text: 'Đã tải file SVG hình đại diện về máy!' });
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
              Tùy chỉnh & Tải ảnh đại diện của bạn
            </h3>
            <p className="text-xs text-[#6B5144]">
              Tạo phiên bản Giáng sinh thật hợp với {participant.fullName} và tải ảnh làm kỷ niệm nhé!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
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
                label={`Hình đại diện của ${participant.fullName}`}
              />
              <p className="font-handwritten mt-1 text-3xl font-bold text-[#9E3545]">
                {participant.fullName}
              </p>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#234D3C]/10 px-3 py-1 text-[11px] font-medium text-[#234D3C]">
                <Sparkles className="h-3 w-3" />
                <span>Xem trước trực tiếp</span>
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
                <span>Kèm tên trên ảnh PNG tải về</span>
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] transition hover:bg-[#31644F] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{saving ? 'Đang lưu…' : 'Lưu hình đại diện của tôi'}</span>
              </button>

              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPng}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#9E3545] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] transition hover:bg-[#B5495A] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>{downloading ? 'Đang tạo ảnh…' : 'Tải ảnh về (.PNG)'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white px-4 py-2 text-[11px] font-semibold text-[#6B5144] transition hover:text-[#234D3C]"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>Tải bản vector (.SVG)</span>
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
                label="Phong cách"
                value={config.genderStyle ?? 'neutral'}
                onChange={(v) =>
                  update('genderStyle', v as 'masculine' | 'feminine' | 'neutral')
                }
                options={GENDER_STYLE_OPTIONS}
              />
              <SelectField
                label="Tông da"
                value={config.skinTone}
                onChange={(v) => update('skinTone', v as SkinTone)}
                options={SKIN_OPTIONS}
              />
              <SelectField
                label="Kiểu tóc"
                value={config.hairStyle}
                onChange={(v) => update('hairStyle', v as HairStyle)}
                options={HAIR_STYLE_OPTIONS}
              />
              <SelectField
                label="Màu tóc"
                value={config.hairColor}
                onChange={(v) => update('hairColor', v as HairColor)}
                options={HAIR_COLOR_OPTIONS}
              />
              <SelectField
                label="Kiểu mắt"
                value={resolveEyeStyle(config)}
                onChange={(v) => {
                  setStatusMsg(null);
                  setConfig((prev) => ({
                    ...prev,
                    eyeStyle: v as EyeStyle,
                    mouthStyle: resolveMouthStyle(prev),
                  }));
                }}
                options={EYE_STYLE_OPTIONS}
              />
              <SelectField
                label="Khuôn miệng"
                value={resolveMouthStyle(config)}
                onChange={(v) => {
                  setStatusMsg(null);
                  setConfig((prev) => ({
                    ...prev,
                    eyeStyle: resolveEyeStyle(prev),
                    mouthStyle: v as MouthStyle,
                  }));
                }}
                options={MOUTH_STYLE_OPTIONS}
              />
              <SelectField
                label="Trang phục"
                value={config.outfitStyle}
                onChange={(v) => update('outfitStyle', v as OutfitStyle)}
                options={OUTFIT_STYLE_OPTIONS}
              />
              <SelectField
                label="Màu áo chính"
                value={config.outfitPrimary}
                onChange={(v) => update('outfitPrimary', v as OutfitColor)}
                options={COLOR_OPTIONS}
              />
              <SelectField
                label="Màu điểm nhấn / khăn"
                value={config.outfitAccent}
                onChange={(v) => update('outfitAccent', v as OutfitColor)}
                options={COLOR_OPTIONS}
              />
              <SelectField
                label="Giày / Dép"
                value={config.footwear ?? 'boots'}
                onChange={(v) => update('footwear', v as FootwearStyle)}
                options={FOOTWEAR_OPTIONS}
              />
              <SelectField
                label="Màu quần"
                value={config.pantsColor ?? 'charcoal'}
                onChange={(v) => update('pantsColor', v as PantsColor)}
                options={PANTS_COLOR_OPTIONS}
              />
              <SelectField
                label="Mũ / Băng đô"
                value={config.hat}
                onChange={(v) => update('hat', v as HatStyle)}
                options={HAT_OPTIONS}
              />
              <SelectField
                label="Phụ kiện Giáng sinh"
                value={config.accessory}
                onChange={(v) => update('accessory', v as Accessory)}
                options={ACCESSORY_OPTIONS}
              />
              <SelectField
                label="Chuyển động"
                value={resolveVisibleIdleMotion(config.idleMotion)}
                onChange={(v) => update('idleMotion', v as IdleMotion)}
                options={IDLE_MOTION_OPTIONS}
              />
              <SelectField
                label="Nền vòng tròn"
                value={config.backdropTint}
                onChange={(v) => update('backdropTint', v as BackdropTint)}
                options={BACKDROP_OPTIONS}
              />
              <SelectField
                label="Họa tiết nền"
                value={config.backdropPattern ?? 'sparkles'}
                onChange={(v) => update('backdropPattern', v as BackdropPattern)}
                options={BACKDROP_PATTERN_OPTIONS}
              />
              <div className="sm:col-span-2">
                <SelectField
                  label="Thú cưng đi cùng"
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
                <span>Quàng khăn ấm</span>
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
                <span>Đeo kính tròn</span>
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
                <span>Kính râm mờ</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasEarring)}
                  onChange={(e) => update('hasEarring', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Đeo khuyên tai</span>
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
                <span>Dáng cơ bắp</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasFreckles)}
                  onChange={(e) => update('hasFreckles', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Tàn nhang nhẹ</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.rosyCheeks)}
                  onChange={(e) => update('rosyCheeks', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Má hồng rạng rỡ</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={Boolean(config.hasFestivePin)}
                  onChange={(e) => update('hasFestivePin', e.target.checked)}
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Ghim cài Noel</span>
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
