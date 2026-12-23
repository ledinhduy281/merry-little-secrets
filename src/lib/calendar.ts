import { isSafeIanaTimezone, sanitizeHttpUrl } from './url-safety';
import { formatVnd, formatVietnameseDate } from './utils';

export interface PublicEventCalendarData {
  eventName: string;
  eventDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timezone: string; // Asia/Ho_Chi_Minh
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
  mapsEmbedQuery: string;
  giftBudgetVnd: number;
  dressCode: string;
  description: string;
  notes: string;
}

function toCompactDateTime(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.replace(/-/g, '');
  const cleanTime = timeStr.replace(/:/g, '').padEnd(4, '0') + '00';
  return `${cleanDate}T${cleanTime}`;
}

function buildCalendarDescription(event: PublicEventCalendarData): string {
  const lines: string[] = [];
  if (event.description.trim()) {
    lines.push(event.description.trim());
  }
  lines.push(`Time: ${event.startTime} - ${event.endTime}, ${formatVietnameseDate(event.eventDate)}`);
  if (event.venueName.trim()) {
    lines.push(`Venue: ${event.venueName.trim()}`);
  }
  if (event.venueAddress.trim()) {
    lines.push(`Address: ${event.venueAddress.trim()}`);
  }
  if (event.giftBudgetVnd > 0) {
    lines.push(`Gift budget: ${formatVnd(event.giftBudgetVnd)}`);
  }
  if (event.dressCode.trim()) {
    lines.push(`Dress code: ${event.dressCode.trim()}`);
  }
  if (event.notes.trim()) {
    lines.push(`Notes: ${event.notes.trim()}`);
  }
  const safeMapsUrl = sanitizeHttpUrl(event.mapsUrl);
  if (safeMapsUrl) {
    lines.push(`Map: ${safeMapsUrl}`);
  }
  return lines.join('\n');
}

function buildLocationString(event: PublicEventCalendarData): string {
  return [event.venueName.trim(), event.venueAddress.trim()].filter(Boolean).join(', ');
}

export function buildGoogleCalendarUrl(event: PublicEventCalendarData): string {
  const start = toCompactDateTime(event.eventDate, event.startTime);
  const end = toCompactDateTime(event.eventDate, event.endTime);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.eventName || 'Christmas Gathering',
    dates: `${start}/${end}`,
    ctz: event.timezone || 'Asia/Ho_Chi_Minh',
    location: buildLocationString(event),
    details: buildCalendarDescription(event),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(event: PublicEventCalendarData): string {
  // Outlook Web accepts ISO-8601 with explicit +07:00 offset for Asia/Ho_Chi_Minh
  const startIso = `${event.eventDate}T${event.startTime}:00+07:00`;
  const endIso = `${event.eventDate}T${event.endTime}:00+07:00`;
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: event.eventName || 'Christmas Gathering',
    startdt: startIso,
    enddt: endIso,
    location: buildLocationString(event),
    body: buildCalendarDescription(event),
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildIcsContent(event: PublicEventCalendarData): string {
  const tz = isSafeIanaTimezone(event.timezone) ? event.timezone.trim() : 'Asia/Ho_Chi_Minh';
  const safeMapsUrl = sanitizeHttpUrl(event.mapsUrl);
  const start = toCompactDateTime(event.eventDate, event.startTime);
  const end = toCompactDateTime(event.eventDate, event.endTime);
  const nowUtc = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const location = escapeIcsText(buildLocationString(event));
  const summary = escapeIcsText(event.eventName || 'Christmas Gathering');
  const description = escapeIcsText(buildCalendarDescription(event));
  const uid = `merry-little-secrets-${event.eventDate}@merrylittlesecrets.local`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Merry Little Secrets//Secret Santa Gathering//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    `TZID:${tz}`,
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0700',
    'TZOFFSETTO:+0700',
    'TZNAME:+07',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART;TZID=${tz}:${start}`,
    `DTEND;TZID=${tz}:${end}`,
    `SUMMARY:${summary}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    safeMapsUrl ? `URL:${escapeIcsText(safeMapsUrl)}` : '',
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return lines.join('\r\n') + '\r\n';
}

export function buildGoogleMapsEmbedUrl(event: Pick<PublicEventCalendarData, 'mapsEmbedQuery' | 'venueName' | 'venueAddress'>): string {
  const query = event.mapsEmbedQuery.trim() || [event.venueName.trim(), event.venueAddress.trim()].filter(Boolean).join(' ');
  if (!query) return '';
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
}
