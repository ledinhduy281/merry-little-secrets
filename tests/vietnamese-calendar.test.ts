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

const VIETNAMESE_FIXTURE_NAMES = [
  'Thiên An',
  'Đình Duy',
  'Tiến Duy',
  'Thành Đạt',
  'Lan Hương',
  'Minh Hường',
  'Cát Tường',
  'Trường Vũ',
] as const;

describe('Vietnamese search normalization', () => {
  it('handles đ/Đ and full Vietnamese diacritics accurately', () => {
    expect(normalizeVietnamese('Đình Duy')).toBe('dinh duy');
    expect(normalizeVietnamese('Tiến Duy')).toBe('tien duy');
    expect(normalizeVietnamese('Cát Tường')).toBe('cat tuong');
  });

  it('matches with and without diacritics and supports partial tokens', () => {
    const matches = (q: string) =>
      VIETNAMESE_FIXTURE_NAMES.filter((name) => matchesVietnameseSearch(name, q));

    expect(matches('Đình Duy')).toEqual(['Đình Duy']);
    expect(matches('Dinh Duy')).toEqual(['Đình Duy']);
    expect(matches('dinh duy')).toEqual(['Đình Duy']);
    expect(matches('Duy')).toEqual(['Đình Duy', 'Tiến Duy']);
    expect(matches('Huong')).toEqual(['Lan Hương', 'Minh Hường']);
    expect(matches('NobodyHere')).toEqual([]);
  });

  it('sorts Vietnamese names alphabetically by given name', () => {
    const sorted = [...VIETNAMESE_FIXTURE_NAMES].sort(compareVietnameseNames);
    expect(sorted[0]).toBe('Thiên An');
    expect(sorted[1]).toBe('Đình Duy');
    expect(sorted[2]).toBe('Tiến Duy');
    expect(sorted[3]).toBe('Thành Đạt');
    expect(sorted[sorted.length - 1]).toBe('Trường Vũ');
    expect(sorted).toEqual([...VIETNAMESE_FIXTURE_NAMES]);
  });
});

describe('Calendar & ICS generation', () => {
  const sampleEvent = {
    eventName: 'Winter Holiday Gift Exchange',
    eventDate: '2026-12-23',
    startTime: '18:00',
    endTime: '21:00',
    timezone: 'Asia/Ho_Chi_Minh',
    venueName: 'Pinewood Winter Bistro',
    venueAddress: '123 Evergreen Lane',
    mapsUrl: 'https://maps.google.com/?q=Pinewood+Winter+Bistro',
    mapsEmbedQuery: 'Pinewood Winter Bistro',
    giftBudgetVnd: 150000,
    dressCode: 'Cozy Festive Sweater',
    description: '',
    notes: '',
  };

  it('builds Google, Outlook, and ICS payloads with Asia/Ho_Chi_Minh and zero secret data', () => {
    const gUrl = buildGoogleCalendarUrl(sampleEvent);
    expect(gUrl).toContain('ctz=Asia%2FHo_Chi_Minh');
    expect(gUrl).toContain('20261223T180000%2F20261223T210000');
    expect(gUrl).toContain('150%2C000');

    const oUrl = buildOutlookCalendarUrl(sampleEvent);
    expect(oUrl).toContain('2026-12-23T18%3A00%3A00%2B07%3A00');
    expect(oUrl).toContain('2026-12-23T21%3A00%3A00%2B07%3A00');

    const ics = buildIcsContent(sampleEvent);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('TZID:Asia/Ho_Chi_Minh');
    expect(ics).toContain('DTSTART;TZID=Asia/Ho_Chi_Minh:20261223T180000');
    expect(ics).toContain('DTEND;TZID=Asia/Ho_Chi_Minh:20261223T210000');
    expect(ics).toContain('SUMMARY:Winter Holiday Gift Exchange');
    expect(ics).toContain('Time: 18:00 - 21:00');
    expect(ics).not.toContain('Secret Santa Recipient');
    expect(ics).not.toContain('MERRY-');
  });
});

describe('Featured hero selection', () => {
  it('selects Nathan Scott, Sophia Clark, and Fiona Grant in order regardless of roster sorting', () => {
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
      'Nathan Scott',
      'Sophia Clark',
      'Fiona Grant',
    ]);
  });
});
