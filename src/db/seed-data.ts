import { DEFAULT_CHARACTER_PRESETS } from '@/components/characters/presets';

export const SEED_PARTICIPANT_NAMES: readonly string[] = [
  'Thiên An',
  'Đình Duy',
  'Tiến Duy',
  'Thành Đạt',
  'Minh Đức',
  'Phương Giang',
  'Thanh Hiển',
  'Lan Hương',
  'Minh Hường',
  'Đăng Khoa',
  'Văn Lâm',
  'Bình Minh',
  'Hoàng Nam',
  'Trọng Nhân',
  'Quỳnh Như',
  'Thanh Phúc',
  'Xuân Quang',
  'Bích Thảo',
  'Thu Thủy',
  'Cát Tường',
  'Hoàng Việt',
  'Trường Vũ',
] as const;

export const DEFAULT_REAL_EVENT_CONFIG = {
  siteTitle: 'Merry Little Secrets',
  welcomeHeadline: 'Merry Christmas',
  welcomeSubtext: 'Giáng sinh này, bạn sẽ mang niềm vui đến cho ai?',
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
  musicEnabledDefault: true,
  customAudioUrl: null as string | null,
  animationsEnabledDefault: true,
} as const;

export function getSeedCharacterPreset(index: number): string {
  return JSON.stringify(DEFAULT_CHARACTER_PRESETS[index % DEFAULT_CHARACTER_PRESETS.length]);
}
