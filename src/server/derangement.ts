import crypto from 'node:crypto';

/**
 * Generates a cryptographically random derangement (bijection with zero fixed points)
 * over the provided participant IDs using Fisher-Yates + rejection sampling.
 */
export function generateDerangement(ids: string[]): Map<string, string> {
  if (ids.length < 2) {
    throw new Error('At least 2 participants are required to generate Secret Santa pairings.');
  }

  const unique = new Set(ids);
  if (unique.size !== ids.length) {
    throw new Error('Participant list contains duplicate IDs.');
  }

  const n = ids.length;
  const shuffled = [...ids];

  // Expected iterations for rejection sampling is ~e (2.718), independent of n >= 2
  while (true) {
    for (let i = n - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    let hasFixedPoint = false;
    for (let i = 0; i < n; i++) {
      if (shuffled[i] === ids[i]) {
        hasFixedPoint = true;
        break;
      }
    }

    if (!hasFixedPoint) {
      const result = new Map<string, string>();
      for (let i = 0; i < n; i++) {
        result.set(ids[i], shuffled[i]);
      }
      return result;
    }
  }
}
