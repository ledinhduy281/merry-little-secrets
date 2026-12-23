const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;
const IANA_TIMEZONE_RE = /^[A-Za-z0-9_/+.-]{1,60}$/;

/**
 * Validates that a URL is an explicit http(s) URL without control characters,
 * CRLF sequences, or embedded userinfo credentials.
 */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizeHttpUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  return isSafeHttpUrl(trimmed) ? trimmed : '';
}

export function isSafeIanaTimezone(tz: string): boolean {
  return IANA_TIMEZONE_RE.test(tz.trim()) && !CONTROL_CHARS_RE.test(tz);
}
