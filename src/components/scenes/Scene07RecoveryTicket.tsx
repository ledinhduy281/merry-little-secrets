'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '@/lib/i18n';

interface Scene07RecoveryTicketProps {
  participantName: string;
  recoveryCode: string;
  onChangeCode: (payload: { newCode?: string; generateRandom?: boolean }) => Promise<{
    ok: boolean;
    newCode?: string;
    error?: string;
  }>;
  onFinishTicket: () => Promise<void>;
}

export function Scene07RecoveryTicket({
  participantName,
  recoveryCode,
  onChangeCode,
  onFinishTicket,
}: Scene07RecoveryTicketProps) {
  const { locale } = useLanguage();
  const isEn = locale === 'en';
  const [copied, setCopied] = useState(false);
  const [showChangeModal, setShowChangeModal] = useState(false);
  const [showConfirmFinish, setShowConfirmFinish] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [changeError, setChangeError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback selection handled gracefully
      setCopied(false);
    }
  };

  const submitCustomCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeError(null);
    setIsUpdating(true);
    const res = await onChangeCode({ newCode: customInput });
    setIsUpdating(false);
    if (!res.ok) {
      setChangeError(res.error ?? (isEn ? 'The new secret code is invalid.' : 'Mã bí mật mới chưa hợp lệ.'));
      return;
    }
    setCustomInput('');
    setShowChangeModal(false);
  };

  const handleGenerateRandom = async () => {
    setChangeError(null);
    setIsUpdating(true);
    const res = await onChangeCode({ generateRandom: true });
    setIsUpdating(false);
    if (!res.ok) {
      setChangeError(res.error ?? (isEn ? 'Could not generate a new code.' : 'Không thể tạo mã mới.'));
      return;
    }
    setCustomInput('');
    setShowChangeModal(false);
  };

  const confirmAndClose = async () => {
    setIsFinishing(true);
    await onFinishTicket();
    setIsFinishing(false);
  };

  return (
    <section className="card-paper relative mx-auto w-full max-w-xl rounded-[2rem] px-5 py-8 text-center sm:px-10 sm:py-10">
      <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#C7A66B]/45 bg-[#FAF6EF] px-3.5 py-1 text-xs font-medium text-[#6B5144]">
        <Sparkles className="h-3.5 w-3.5 text-[#C7A66B]" />
        <span>
          {isEn
            ? `Christmas ticket for ${participantName}`
            : `Tấm vé Giáng sinh của ${participantName}`}
        </span>
      </div>

      <h2 className="font-editorial text-3xl font-semibold text-[#234D3C] sm:text-4xl">
        {isEn ? 'Your secret code' : 'Mã bí mật của bạn'}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#6B5144] sm:text-base">
        {isEn
          ? 'A little key to find your Christmas secret again anytime.'
          : 'Một chiếc chìa khóa nhỏ để bạn tìm lại bí mật Giáng sinh của mình.'}
      </p>

      {/* Keepsake Christmas Ticket */}
      <div className="relative mx-auto mt-6 max-w-md rounded-3xl border-2 border-dashed border-[#C7A66B] bg-gradient-to-br from-[#FFFDF9] to-[#F6EFE2] px-5 py-6 shadow-sm">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B5144]">
          {isEn
            ? 'Merry Little Secrets · Keepsake Ticket'
            : 'Ông Già Noel Bí Mật · Vé Lưu Niệm'}
        </p>
        <p
          data-testid="recovery-code-display"
          className="mt-3 select-all break-all font-mono text-2xl font-bold tracking-wider text-[#9E3545] sm:text-3xl"
        >
          {recoveryCode}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2.5 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#31644F]"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? (isEn ? 'Copied!' : 'Đã sao chép!') : (isEn ? 'Copy code' : 'Sao chép mã')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setChangeError(null);
              setShowChangeModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-sm font-semibold text-[#6B5144] transition hover:border-[#234D3C] hover:text-[#234D3C]"
          >
            <KeyRound className="h-4 w-4" />
            <span>{isEn ? 'Change secret code' : 'Đổi mã bí mật'}</span>
          </button>
        </div>
      </div>

      {/* Important friendly reminders */}
      <div className="mx-auto mt-6 max-w-md space-y-2.5 rounded-2xl border border-[#9E3545]/25 bg-[#E8C7C8]/20 px-5 py-4 text-left text-xs leading-relaxed text-[#2B2420] sm:text-sm">
        <p className="flex items-center gap-2 font-bold text-[#9E3545]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            {isEn
              ? 'Please remember to save this secret code!'
              : 'Hãy nhớ lưu lại mã bí mật này nhé!'}
          </span>
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-[#6B5144]">
          <li>
            {isEn
              ? 'If you ever forget who you are gifting to, use this secret code to view your match again.'
              : 'Nếu sau này bạn quên mình sẽ tặng quà cho ai, hãy sử dụng mã bí mật này để xem lại kết quả.'}
          </li>
          <li>
            <strong className="text-[#2B2420]">
              {isEn
                ? 'This code is shown only once. After closing this ticket, you cannot view it again.'
                : 'Mã sẽ chỉ được hiển thị một lần. Sau khi đóng tấm vé này, bạn sẽ không thể xem lại mã.'}
            </strong>
          </li>
          <li>
            {isEn
              ? 'If you lose your code and current session, your secret cannot be recovered — not even by the organizer.'
              : 'Nếu quên mã và không còn quyền truy cập vào phiên hiện tại, bạn sẽ không thể khôi phục bí mật của mình. Ngay cả ban tổ chức cũng không thể cung cấp lại mã cho bạn.'}
          </li>
          <li>
            {isEn ? 'Do not share this code with anyone!' : 'Đừng chia sẻ mã này với bất kỳ ai nhé!'}
          </li>
        </ul>
      </div>

      <div className="mt-7">
        <button
          type="button"
          onClick={() => setShowConfirmFinish(true)}
          className="inline-flex w-full max-w-xs items-center justify-center rounded-full bg-[#9E3545] px-8 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(158,53,69,0.5)] transition hover:bg-[#B5495A]"
        >
          {isEn ? 'Finish' : 'Hoàn tất'}
        </button>
      </div>

      {/* Modal: Đổi mã bí mật */}
      {showChangeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-code-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="card-paper w-full max-w-md rounded-3xl p-6 text-left">
            <h3 id="change-code-title" className="font-editorial text-2xl font-semibold text-[#234D3C]">
              {isEn ? 'Change secret code' : 'Đổi mã bí mật'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6B5144]">
              {isEn
                ? 'Choose 8–32 characters using at least 2 character types (uppercase, lowercase, numbers, or symbols) without your name. Your old code becomes invalid immediately.'
                : 'Mã mới cần dài 8–32 ký tự, kết hợp ít nhất 2 loại ký tự (chữ hoa, chữ thường, số hoặc ký tự đặc biệt) và không chứa tên của bạn. Mã cũ sẽ hết hiệu lực ngay lập tức.'}
            </p>

            <form onSubmit={submitCustomCode} className="mt-4 space-y-3">
              <div>
                <label htmlFor="custom-secret-code" className="block text-xs font-semibold text-[#2B2420]">
                  {isEn ? 'Enter your preferred secret code' : 'Nhập mã bí mật bạn muốn đặt'}
                </label>
                <input
                  id="custom-secret-code"
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder={isEn ? 'e.g., Noel2026! or Merry#79' : 'Ví dụ: Noel2026! hoặc Merry#79'}
                  className="mt-1.5 w-full rounded-xl border border-[#C7A66B]/60 bg-white px-4 py-2.5 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
                />
              </div>

              {changeError && (
                <p role="alert" className="text-xs font-medium text-[#9E3545]">
                  {changeError}
                </p>
              )}

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isUpdating || !customInput.trim()}
                  className="inline-flex w-full items-center justify-center rounded-full bg-[#234D3C] px-5 py-2.5 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#31644F] disabled:opacity-50"
                >
                  {isUpdating
                    ? isEn
                      ? 'Saving new code…'
                      : 'Đang lưu mã mới…'
                    : isEn
                    ? 'Save new code'
                    : 'Lưu mã mới này'}
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={handleGenerateRandom}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#C7A66B]/60 bg-[#FAF6EF] px-5 py-2.5 text-sm font-semibold text-[#6B5144] transition hover:text-[#234D3C]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {isEn ? 'Or generate a random code' : 'Hoặc tạo ngẫu nhiên một mã mới'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => setShowChangeModal(false)}
                  className="mt-1 text-center text-xs font-medium text-[#6B5144] underline underline-offset-4"
                >
                  {isEn ? 'Close' : 'Đóng lại'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gentle reminder modal before closing ticket */}
      {showConfirmFinish && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-ticket-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="card-paper w-full max-w-sm rounded-3xl p-6 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#E8C7C8]/45 text-[#9E3545]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 id="finish-ticket-title" className="font-editorial text-xl font-semibold text-[#234D3C]">
              {isEn ? 'Have you saved your secret code?' : 'Bạn đã lưu lại mã bí mật chưa?'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6B5144]">
              {isEn
                ? 'Once closed, this ticket cannot be shown again. Continue whenever you have copied or saved your code!'
                : 'Sau khi đóng tấm vé này, mã bí mật sẽ không còn hiển thị lại nữa. Bạn vẫn có thể tiếp tục bất cứ lúc nào nếu đã ghi nhớ hoặc sao chép mã nhé!'}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={isFinishing}
                onClick={confirmAndClose}
                className="w-full rounded-full bg-[#234D3C] px-5 py-3 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#31644F]"
              >
                {isFinishing
                  ? isEn
                    ? 'Finishing…'
                    : 'Đang hoàn tất…'
                  : isEn
                  ? 'I saved it, continue'
                  : 'Tôi đã lưu, tiếp tục'}
              </button>
              <button
                type="button"
                disabled={isFinishing}
                onClick={() => setShowConfirmFinish(false)}
                className="w-full rounded-full border border-[#6B5144]/30 bg-white px-5 py-2.5 text-sm font-medium text-[#6B5144]"
              >
                {isEn ? 'Go back to view code' : 'Quay lại để xem mã'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
