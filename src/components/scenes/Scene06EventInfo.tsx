'use client';

import React from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  Gift,
  MapPin,
  Shirt,
  StickyNote,
} from 'lucide-react';
import {
  buildGoogleCalendarUrl,
  buildGoogleMapsEmbedUrl,
  buildOutlookCalendarUrl,
} from '@/lib/calendar';
import { formatVietnameseDate, formatVnd } from '@/lib/utils';
import type { PublicEventConfigDto } from '@/server/queries';

interface Scene06EventInfoProps {
  event: PublicEventConfigDto;
  ticketPending: boolean;
  onContinue: () => void;
  onBack?: () => void;
}

export function Scene06EventInfo({
  event,
  ticketPending,
  onContinue,
  onBack,
}: Scene06EventInfoProps) {
  const googleCalUrl = buildGoogleCalendarUrl(event);
  const outlookCalUrl = buildOutlookCalendarUrl(event);
  const mapsEmbedUrl = buildGoogleMapsEmbedUrl(event);
  const icsHref =
    event.mode === 'sandbox' ? '/api/event/calendar.ics?mode=sandbox' : '/api/event/calendar.ics';

  return (
    <section className="card-paper relative mx-auto w-full max-w-2xl rounded-[2rem] px-5 py-8 sm:px-10 sm:py-10">
      <div className="text-center">
        <p className="font-editorial text-lg italic text-[#9E3545]">
          Save the date, Santa is waiting!
        </p>
        <h2 className="font-editorial mt-1 text-3xl font-semibold text-[#234D3C] sm:text-4xl">
          Christmas Gathering
        </h2>
        <p className="mt-2 text-base font-semibold text-[#6B5144]">{event.eventName}</p>
      </div>

      {/* Invitation Card Details */}
      <div className="mt-6 space-y-3 rounded-3xl border border-[#C7A66B]/40 bg-[#FAF6EF] p-5 text-sm sm:p-6">
        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-[#9E3545]" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#6B5144]">Ngày tổ chức</p>
            <p className="font-semibold text-[#2B2420]">{formatVietnameseDate(event.eventDate)}</p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#234D3C]" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#6B5144]">Thời gian</p>
            <p className="font-semibold text-[#2B2420]">
              {event.startTime} – {event.endTime} (Giờ Việt Nam)
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#9E3545]" />
          <div className="flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-[#6B5144]">Địa điểm</p>
            <p className="font-semibold text-[#2B2420]">{event.venueName}</p>
            {event.venueAddress && <p className="mt-0.5 text-[#6B5144]">{event.venueAddress}</p>}
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-[#C7A66B]" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#6B5144]">Ngân sách quà gợi ý</p>
            <p className="font-semibold text-[#234D3C]">{formatVnd(event.giftBudgetVnd)}</p>
          </div>
        </div>

        {event.dressCode && (
          <div className="flex items-start gap-3">
            <Shirt className="mt-0.5 h-5 w-5 shrink-0 text-[#6B5144]" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#6B5144]">Trang phục</p>
              <p className="font-medium text-[#2B2420]">{event.dressCode}</p>
            </div>
          </div>
        )}

        {(event.description || event.notes) && (
          <div className="flex items-start gap-3 border-t border-[#C7A66B]/25 pt-3">
            <StickyNote className="mt-0.5 h-5 w-5 shrink-0 text-[#6B5144]" />
            <div className="space-y-1 text-[#2B2420]">
              {event.description && <p>{event.description}</p>}
              {event.notes && <p className="text-[#6B5144]">{event.notes}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Google Maps Preview + Directions */}
      {(mapsEmbedUrl || event.mapsUrl) && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-[#C7A66B]/35 bg-white/85">
          {mapsEmbedUrl && (
            <iframe
              title={`Bản đồ tới ${event.venueName}`}
              src={mapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-48 w-full border-0"
            />
          )}
          {event.mapsUrl && (
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="truncate text-xs font-medium text-[#6B5144]">
                {event.venueName}
              </span>
              <a
                href={event.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#234D3C] px-4 py-2 text-xs font-semibold text-[#FAF6EF] transition hover:bg-[#31644F]"
              >
                <span>Xem đường đi</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Calendar Integration */}
      <div className="mt-6 rounded-2xl border border-[#C7A66B]/30 bg-[#F3ECE0]/60 p-4 text-center">
        <p className="text-sm font-semibold text-[#234D3C]">
          Đừng quên cuộc hẹn của chúng ta nhé!
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
          <a
            href={googleCalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#234D3C]/30 bg-white px-4 py-2 text-xs font-semibold text-[#234D3C] transition hover:bg-[#234D3C] hover:text-[#FAF6EF]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Thêm vào Google Calendar</span>
          </a>

          <a
            href={outlookCalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white px-4 py-2 text-xs font-semibold text-[#6B5144] transition hover:bg-[#6B5144] hover:text-[#FAF6EF]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Thêm vào Outlook Calendar</span>
          </a>

          <a
            href={icsHref}
            download="christmas-gathering.ics"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#9E3545]/30 bg-white px-4 py-2 text-xs font-semibold text-[#9E3545] transition hover:bg-[#9E3545] hover:text-[#FAF6EF]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Tải sự kiện lịch (.ics)</span>
          </a>
        </div>
      </div>

      {/* Navigation CTA */}
      <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex w-full items-center justify-center rounded-full border border-[#6B5144]/30 bg-white/80 px-5 py-3 text-sm font-semibold text-[#6B5144] transition hover:text-[#234D3C] sm:w-auto"
          >
            Xem lại người nhận quà
          </button>
        )}
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#234D3C] px-8 py-3.5 text-base font-semibold text-[#FAF6EF] shadow-[0_12px_24px_-10px_rgba(35,77,60,0.5)] transition hover:bg-[#31644F] sm:w-auto"
        >
          <span>{ticketPending ? 'Nhận mã bí mật của bạn' : 'Đến Bảng thành viên'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
