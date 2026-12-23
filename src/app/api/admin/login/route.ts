import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import {
  ADMIN_COOKIE_NAME,
  adminCookieOptions,
  checkSameOrigin,
  createAdminSession,
  getClientIpHash,
} from '@/server/auth';
import { sealCookiePayload, timingSafeEqualString, verifyAdminPassword } from '@/server/crypto';
import {
  checkRateLimit,
  incrementRateLimit,
  pruneExpiredRateLimits,
  resetRateLimit,
} from '@/server/rate-limit';
import { parseJsonBody } from '@/server/request-guard';

const LoginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

const ADMIN_IP_MAX_ATTEMPTS = 8;
const ADMIN_GLOBAL_MAX_ATTEMPTS = 20;
const ADMIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ipHash = getClientIpHash(req);
  const ipRateKey = `admin_login:${ipHash}`;
  const globalRateKey = 'admin_login_global';

  const [ipStatus, globalStatus] = await Promise.all([
    checkRateLimit(ipRateKey, ADMIN_IP_MAX_ATTEMPTS, ADMIN_WINDOW_MS),
    checkRateLimit(globalRateKey, ADMIN_GLOBAL_MAX_ATTEMPTS, ADMIN_WINDOW_MS),
  ]);
  if (!ipStatus.allowed || !globalStatus.allowed) {
    return NextResponse.json(
      { error: 'Too many failed login attempts. Please try again in a few minutes.' },
      { status: 429 }
    );
  }

  const body = await parseJsonBody(req, LoginSchema, {
    maxBytes: 4096,
    errorMessage: 'Please enter both username and password.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const expectedUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
  const usernameOk = timingSafeEqualString(body.data.username.trim(), expectedUser);
  const passwordOk = await verifyAdminPassword(body.data.password);

  if (!usernameOk || !passwordOk) {
    await Promise.all([
      incrementRateLimit(ipRateKey, ADMIN_WINDOW_MS),
      incrementRateLimit(globalRateKey, ADMIN_WINDOW_MS),
    ]);
    await logAudit('live', 'system', 'admin_login_failed', { ipHash });
    return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
  }

  await Promise.all([resetRateLimit(ipRateKey), pruneExpiredRateLimits()]);
  const payload = await createAdminSession(expectedUser);
  await logAudit('live', 'admin', 'admin_login', { username: expectedUser });

  const res = NextResponse.json({ ok: true, username: expectedUser });
  res.cookies.set(
    ADMIN_COOKIE_NAME,
    sealCookiePayload(payload),
    adminCookieOptions(60 * 60 * 24)
  );
  return res;
}
