import type { NextRequest } from 'next/server';
import type { z } from 'zod';

export type ParseJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

/**
 * Safely enforces JSON Content-Type, caps payload size, and validates against a Zod schema
 * to block simple HTML-form CSRF requests and oversized body DoS attempts.
 */
export async function parseJsonBody<T>(
  req: NextRequest,
  schema: z.ZodType<T>,
  options: { maxBytes?: number; errorMessage?: string } = {}
): Promise<ParseJsonResult<T>> {
  const maxBytes = options.maxBytes ?? 16384;
  const fallbackError = options.errorMessage ?? 'Invalid request payload.';

  const contentType = req.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      status: 415,
      error: 'Content-Type must be application/json.',
    };
  }

  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: 'Request payload is too large.',
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      status: 400,
      error: fallbackError,
    };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: 'Request payload is too large.',
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      status: 400,
      error: fallbackError,
    };
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      status: 400,
      error: fallbackError,
    };
  }

  return { ok: true, data: validated.data };
}
