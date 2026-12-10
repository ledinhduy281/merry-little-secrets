import { describe, expect, it } from 'vitest';
import { generateDerangement } from '@/server/derangement';

describe('generateDerangement', () => {
  it('rejects fewer than 2 participants', () => {
    expect(() => generateDerangement([])).toThrow();
    expect(() => generateDerangement(['only-one'])).toThrow();
  });

  it('produces valid fixed-point-free bijections across 1,000 runs for n = 2, 3, 23, 50', () => {
    const sizes = [2, 3, 23, 50];
    for (const n of sizes) {
      const ids = Array.from({ length: n }, (_, i) => `user-${i + 1}`);
      for (let run = 0; run < 250; run++) {
        const map = generateDerangement(ids);
        expect(map.size).toBe(n);

        const seenRecipients = new Set<string>();
        for (const giver of ids) {
          const recipient = map.get(giver);
          expect(recipient).toBeDefined();
          expect(recipient).not.toBe(giver);
          seenRecipients.add(recipient!);
        }
        expect(seenRecipients.size).toBe(n);
      }
    }
  });
});
