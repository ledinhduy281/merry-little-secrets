import { normalizeVietnamese } from '@/lib/vietnamese';
import type { PublicParticipantDto } from '@/server/queries';

const FEATURED_HERO_NAMES = ['Nathan Scott', 'Sophia Clark', 'Fiona Grant'];

/**
 * Picks the 3 featured hero characters shown on the welcome and draft teaser cards:
 * Nathan Scott (left), Sophia Clark (center), Fiona Grant (right), filling any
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
