import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import {
  ADMIN_COOKIE_NAME,
  checkSameOrigin,
  cookieOptions,
  createAdminSession,
  getClientIpHash,
} from '@/server/auth';
import { sealCookiePayload, verifyAdminPassword } from '@/server/crypto';
import { checkRateLimit, incrementRateLimit, resetRateLimit } from '@/server/rate-limit';

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const ADMIN_MAX_ATTEMPTS = 8;
const ADMIN_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();

  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ipHash = getClientIpHash(req);
  const rateKey = `admin_login:${ipHash}`;
  const rateStatus = await checkRateLimit(rateKey, ADMIN_MAX_ATTEMPTS, ADMIN_WINDOW_MS);
  if (!rateStatus.allowed) {
    return NextResponse.json(
      { error: 'Too many failed login attempts. Please try again in a few minutes.' },
      { status: 429 }
    );
  }

  let parsed: z.infer<typeof LoginSchema>;
  try {
    parsed = LoginSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Please enter both username and password.' }, { status: 400 });
  }

  const expectedUser = process.env.ADMIN_USERNAME?.trim() || 'admin';
  const passwordOk = await verifyAdminPassword(parsed.password);
  if (parsed.username.trim() !== expectedUser || !passwordOk) {
    await incrementRateLimit(rateKey, ADMIN_WINDOW_MS);
    return NextResponse.json({ error: 'Invalid username or password.' }, { status: 401 });
  }

  await resetRateLimit(rateKey);
  const payload = await createAdminSession(expectedUser);
  await logAudit('live', 'admin', 'admin_login', { username: expectedUser });

  const res = NextResponse.json({ ok: true, username: expectedUser });
  res.cookies.set(ADMIN_COOKIE_NAME, sealCookiePayload(payload), cookieOptions(60 * 60 * 24 * 7));
  return res;
}
