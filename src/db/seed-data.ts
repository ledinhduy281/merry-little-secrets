import { DEFAULT_CHARACTER_PRESETS } from '@/components/characters/presets';

export const SEED_PARTICIPANT_NAMES: readonly string[] = [
  'Alice Chen',
  'Ben Carter',
  'Caleb Brooks',
  'David Ross',
  'Ethan Novak',
  'Fiona Grant',
  'Gabriel Kim',
  'Hannah Stone',
  'Iris Lin',
  'Jack Foster',
  'Kevin Wu',
  'Liam Reed',
  'Marcus Bell',
  'Nathan Scott',
  'Olivia Diaz',
  'Owen Park',
  'Paul Malik',
  'Rachel Hayes',
  'Sophia Clark',
  'Theo Walker',
  'Victor Patel',
  'Zoe Harper',
] as const;

export const DEFAULT_REAL_EVENT_CONFIG = {
  siteTitle: 'Merry Little Secrets',
  welcomeHeadline: 'Merry Christmas',
  welcomeSubtext: 'Who will you bring holiday joy to this Christmas?',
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
  musicEnabledDefault: true,
  customAudioUrl: null as string | null,
  animationsEnabledDefault: true,
} as const;

export function getSeedCharacterPreset(index: number): string {
  return JSON.stringify(DEFAULT_CHARACTER_PRESETS[index % DEFAULT_CHARACTER_PRESETS.length]);
}
