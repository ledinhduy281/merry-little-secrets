import { normalizeVietnamese } from '@/lib/vietnamese';
import type { PublicParticipantDto } from '@/server/queries';

const FEATURED_HERO_NAMES = ['Trọng Nhân', 'Thu Thủy', 'Phương Giang'];

/**
 * Picks the 3 featured hero characters shown on the welcome & draft teaser cards:
 * Trọng Nhân (left), Thu Thủy (center), Phương Giang (right), filling any
 * missing slots from the remaining roster without duplicates.
 */
export function selectFeaturedHeroParticipants(
  participants: PublicParticipantDto[],
): PublicParticipantDto[] {
  const chosen: PublicParticipantDto[] = [];
  const usedIds = new Set<string>();

  for (const target of FEATURED_HERO_NAMES) {
    const normalizedTarget = normalizeVietnamese(target);
    const match = participants.find(
      (p) => !usedIds.has(p.id) && normalizeVietnamese(p.fullName) === normalizedTarget,
    );
    if (match) {
      chosen.push(match);
      usedIds.add(match.id);
    }
  }

  for (const p of participants) {
    if (chosen.length >= 3) break;
    if (!usedIds.has(p.id)) {
      chosen.push(p);
      usedIds.add(p.id);
    }
  }

  return chosen;
}
