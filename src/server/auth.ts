import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { getDbContext, type DbContext } from '@/db';
import type { AppMode } from '@/db/schema';
import {
  getCookieSigningSecret,
  hmacSha256Hex,
  openCookiePayload,
  sealCookiePayload,
  sha256Hex,
} from '@/server/crypto';
import type {
  ParticipantSessionCookiePayload,
  PendingTicketCookiePayload,
} from '@/server/vault/assignments-vault';

export const ADMIN_COOKIE_NAME = 'mls_admin_session';

export function getParticipantSessionCookieName(mode: AppMode): string {
  return mode === 'sandbox' ? 'mls_session_sandbox' : 'mls_session_live';
}

export function getPendingTicketCookieName(mode: AppMode): string {
  return mode === 'sandbox' ? 'mls_pending_sandbox' : 'mls_pending_live';
}

export interface AdminSessionCookiePayload {
  sid: string;
  username: string;
  token: string;
}

function getRightmostHeaderIp(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const parts = headerValue
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : null;
}

/**
 * Extracts a proxy-trusted client IP and hashes it with HMAC-SHA256 so rate-limit
 * and audit logs resist both X-Forwarded-For left-hop spoofing and IP rainbow tables.
 */
export function getClientIpHash(req: NextRequest): string {
  const ip =
    getRightmostHeaderIp(req.headers.get('x-vercel-forwarded-for')) ||
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    getRightmostHeaderIp(req.headers.get('x-forwarded-for')) ||
    'local';

  try {
    return hmacSha256Hex(getCookieSigningSecret(), ip).slice(0, 24);
  } catch {
    return sha256Hex(ip).slice(0, 24);
  }
}

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export function adminCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export function readParticipantSessionCookie(
  req: NextRequest,
  mode: AppMode
): ParticipantSessionCookiePayload | null {
  const raw = req.cookies.get(getParticipantSessionCookieName(mode))?.value;
  return openCookiePayload<ParticipantSessionCookiePayload>(raw);
}

export function readPendingTicketCookie(
  req: NextRequest,
  mode: AppMode
): PendingTicketCookiePayload | null {
  const raw = req.cookies.get(getPendingTicketCookieName(mode))?.value;
  return openCookiePayload<PendingTicketCookiePayload>(raw);
}

export function setParticipantSessionCookie(
  res: NextResponse,
  mode: AppMode,
  payload: ParticipantSessionCookiePayload
): void {
  res.cookies.set(
    getParticipantSessionCookieName(mode),
    sealCookiePayload(payload),
    cookieOptions(60 * 60 * 24 * 60)
  );
}

export function setPendingTicketCookie(
  res: NextResponse,
  mode: AppMode,
  payload: PendingTicketCookiePayload
): void {
  res.cookies.set(
    getPendingTicketCookieName(mode),
    sealCookiePayload(payload),
    cookieOptions(60 * 60 * 24 * 7)
  );
}

export function clearPendingTicketCookie(res: NextResponse, mode: AppMode): void {
  res.cookies.set(getPendingTicketCookieName(mode), '', cookieOptions(0));
}

export async function getAuthenticatedAdmin(
  req: NextRequest,
  ctx: DbContext = getDbContext()
): Promise<{ sid: string; username: string } | null> {
  const raw = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const payload = openCookiePayload<AdminSessionCookiePayload>(raw);
  if (!payload) return null;

  const res = await ctx.client.execute({
    sql: 'SELECT id, username, expires_at FROM admin_sessions WHERE id = ? AND token_hash = ? LIMIT 1',
    args: [payload.sid, sha256Hex(payload.token)],
  });
  const row = res.rows[0];
  if (!row || Number(row.expires_at) <= Date.now()) {
    return null;
  }
  return { sid: String(row.id), username: String(row.username) };
}

export async function createAdminSession(
  username: string,
  ctx: DbContext = getDbContext()
): Promise<AdminSessionCookiePayload> {
  const sid = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + 1000 * 60 * 60 * 24; // 24-hour TTL

  // Opportunistically clean up expired admin sessions
  await ctx.client.execute({
    sql: 'DELETE FROM admin_sessions WHERE expires_at <= ?',
    args: [now],
  });

  await ctx.client.execute({
    sql: 'INSERT INTO admin_sessions (id, token_hash, username, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    args: [sid, sha256Hex(token), username, now, expiresAt],
  });

  return { sid, username, token };
}

export async function resolveAuthorizedMode(
  req: NextRequest,
  ctx: DbContext = getDbContext()
): Promise<AppMode | null> {
  const requested =
    req.nextUrl.searchParams.get('mode') ?? req.headers.get('x-mls-mode') ?? 'live';
  if (requested === 'sandbox') {
    const admin = await getAuthenticatedAdmin(req, ctx);
    if (!admin) return null;
    return 'sandbox';
  }
  return 'live';
}

export function checkSameOrigin(req: NextRequest): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }

  const expectedHost =
    req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    req.headers.get('host')?.trim();
  const expectedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();

  const origin = req.headers.get('origin')?.trim();
  if (origin) {
    if (origin === 'null') return false;
    if (!expectedHost) return false;
    try {
      const parsed = new URL(origin);
      if (parsed.host !== expectedHost) return false;
      if (expectedProto === 'https' && parsed.protocol !== 'https:') return false;
      return true;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get('referer')?.trim();
  if (referer && expectedHost) {
    try {
      const parsed = new URL(referer);
      if (parsed.host !== expectedHost) return false;
      if (expectedProto === 'https' && parsed.protocol !== 'https:') return false;
      return true;
    } catch {
      return false;
    }
  }

  return true;
}
