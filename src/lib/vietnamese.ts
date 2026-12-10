/**
 * Vietnamese text normalization and diacritic-insensitive search helpers.
 * Note: Unicode NFD does not decompose the Vietnamese letter đ/Đ,
 * so we explicitly map both lowercase and uppercase forms to 'd'.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesVietnameseSearch(fullName: string, rawQuery: string): boolean {
  const query = rawQuery.trim();
  if (!query) return true;

  const normName = normalizeVietnamese(fullName);
  const normQuery = normalizeVietnamese(query);
  if (!normQuery) return true;

  const queryTokens = normQuery.split(' ').filter(Boolean);
  const nameTokens = normName.split(' ').filter(Boolean);

  if (queryTokens.length === 1) {
    return nameTokens.some((nt) => nt.startsWith(queryTokens[0]));
  }

  return (
    normName.includes(normQuery) ||
    queryTokens.every((qt) => nameTokens.some((nt) => nt.startsWith(qt)))
  );
}

/**
 * Compares two Vietnamese full names alphabetically by given name (tên — last token),
 * then by the preceding family/middle name tokens using Vietnamese locale rules.
 */
export function compareVietnameseNames(a: string, b: string): number {
  const partsA = a.trim().split(/\s+/).filter(Boolean);
  const partsB = b.trim().split(/\s+/).filter(Boolean);
  const givenA = partsA[partsA.length - 1] ?? '';
  const givenB = partsB[partsB.length - 1] ?? '';

  const baseCmp = givenA.localeCompare(givenB, 'vi', { sensitivity: 'base' });
  if (baseCmp !== 0) return baseCmp;

  const accentCmp = givenA.localeCompare(givenB, 'vi');
  if (accentCmp !== 0) return accentCmp;

  return a.trim().localeCompare(b.trim(), 'vi');
}
