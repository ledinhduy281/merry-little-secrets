import { describe, expect, it } from 'vitest';
import { selectFeaturedHeroParticipants } from '@/components/scenes/featured-hero';
import { SEED_PARTICIPANT_NAMES } from '@/db/seed-data';
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  buildOutlookCalendarUrl,
} from '@/lib/calendar';
import {
  compareVietnameseNames,
  matchesVietnameseSearch,
  normalizeVietnamese,
} from '@/lib/vietnamese';

describe('Vietnamese search normalization', () => {
  it('handles đ/Đ and full Vietnamese diacritics accurately', () => {
    expect(normalizeVietnamese('Đình Duy')).toBe('dinh duy');
    expect(normalizeVietnamese('Tiến Duy')).toBe('tien duy');
    expect(normalizeVietnamese('Cát Tường')).toBe('cat tuong');
  });

  it('matches with and without diacritics and supports partial tokens', () => {
    const matches = (q: string) =>
      SEED_PARTICIPANT_NAMES.filter((name) => matchesVietnameseSearch(name, q));

    expect(matches('Đình Duy')).toEqual(['Đình Duy']);
    expect(matches('Dinh Duy')).toEqual(['Đình Duy']);
    expect(matches('dinh duy')).toEqual(['Đình Duy']);
    expect(matches('Duy')).toEqual(['Đình Duy', 'Tiến Duy']);
    expect(matches('Huong')).toEqual(['Lan Hương', 'Minh Hường']);
    expect(matches('KhongCoAi')).toEqual([]);
  });

  it('sorts Vietnamese names alphabetically by given name (tên)', () => {
    const sorted = [...SEED_PARTICIPANT_NAMES].sort(compareVietnameseNames);
    expect(sorted[0]).toBe('Thiên An');
    expect(sorted[1]).toBe('Đình Duy');
    expect(sorted[2]).toBe('Tiến Duy');
    expect(sorted[3]).toBe('Thành Đạt');
    expect(sorted[21]).toBe('Trường Vũ');
    expect(sorted).toEqual([...SEED_PARTICIPANT_NAMES]);
  });
});

describe('Calendar & ICS generation', () => {
  const sampleEvent = {
    eventName: 'Tiệc Giáng Sinh ETE',
    eventDate: '2026-12-23',
    startTime: '11:00',
    endTime: '14:00',
    timezone: 'Asia/Ho_Chi_Minh',
    venueName: 'Cửu Vân Long Premium - Vincom Thủ Đức',
    venueAddress: '',
    mapsUrl: 'https://maps.app.goo.gl/Wi5r87wztgiFonkT7',
    mapsEmbedQuery: 'Cửu Vân Long Premium - Vincom Thủ Đức',
    giftBudgetVnd: 150000,
    dressCode: '',
    description: '',
    notes: '',
  };

  it('builds Google, Outlook, and ICS payloads with Asia/Ho_Chi_Minh and zero secret data', () => {
    const gUrl = buildGoogleCalendarUrl(sampleEvent);
    expect(gUrl).toContain('ctz=Asia%2FHo_Chi_Minh');
    expect(gUrl).toContain('20261223T110000%2F20261223T140000');
    expect(gUrl).toContain('150.000');

    const oUrl = buildOutlookCalendarUrl(sampleEvent);
    expect(oUrl).toContain('2026-12-23T11%3A00%3A00%2B07%3A00');
    expect(oUrl).toContain('2026-12-23T14%3A00%3A00%2B07%3A00');

    const ics = buildIcsContent(sampleEvent);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('TZID:Asia/Ho_Chi_Minh');
    expect(ics).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20261223T110000');
    expect(ics).toContain('DTEND;TZID=Asia/Ho_Chi_Minh:20261223T140000');
    expect(ics).toContain('SUMMARY:Tiệc Giáng Sinh ETE');
    expect(ics).not.toContain('Secret Santa Recipient');
    expect(ics).not.toContain('MERRY-');
  });
});

describe('Featured hero selection', () => {
  it('selects Trọng Nhân, Thu Thủy, and Phương Giang in order regardless of roster sorting', () => {
    const roster = SEED_PARTICIPANT_NAMES.map((fullName, idx) => ({
      id: `p-${idx + 1}`,
      fullName,
      normalizedName: normalizeVietnamese(fullName),
      sortOrder: idx + 1,
      characterConfigJson: '{}',
      hasDrawn: false,
    }));

    const featured = selectFeaturedHeroParticipants(roster);
    expect(featured.map((p) => p.fullName)).toEqual([
      'Trọng Nhân',
      'Thu Thủy',
      'Phương Giang',
    ]);
  });
});
