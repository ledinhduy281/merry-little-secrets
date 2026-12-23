import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createDbContext, type DbContext } from '@/db';
import { initializeDatabase } from '@/db/init';
import { buildIcsContent } from '@/lib/calendar';
import { isSafeHttpUrl, isSafeIanaTimezone, sanitizeHttpUrl } from '@/lib/url-safety';
import { checkSameOrigin, getClientIpHash } from '@/server/auth';
import { timingSafeEqualString, verifyAdminPassword } from '@/server/crypto';
import { consumeRateLimit, incrementRateLimit } from '@/server/rate-limit';
import { parseJsonBody } from '@/server/request-guard';
import {
  claimDraw,
  openEventAndGenerateDerangement,
  recoverWithCode,
  VaultError,
} from '@/server/vault/assignments-vault';

function makeReq(url: string, init: RequestInit = {}): NextRequest {
  return new NextRequest(url, init as unknown as ConstructorParameters<typeof NextRequest>[1]);
}

describe('Security hardening controls', () => {
  let tmpDir: string;
  let ctx: DbContext;

  beforeEach(async () => {
    process.env.APP_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    process.env.COOKIE_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');
    process.env.ADMIN_PASSWORD = 'StrongTestPassword!99';
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mls-sec-'));
    ctx = createDbContext(`file:${path.join(tmpDir, 'sec.db')}`);
    await initializeDatabase(ctx);
  });

  afterEach(() => {
    ctx.client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('prevents X-Forwarded-For left-hop spoofing in getClientIpHash', () => {
    const req1 = makeReq('https://example.com/api/recover', {
      headers: { 'x-forwarded-for': '1.2.3.4, 203.0.113.10' },
    });
    const req2 = makeReq('https://example.com/api/recover', {
      headers: { 'x-forwarded-for': '9.9.9.9, 203.0.113.10' },
    });
    const req3 = makeReq('https://example.com/api/recover', {
      headers: {
        'x-forwarded-for': '9.9.9.9, 203.0.113.10',
        'x-vercel-forwarded-for': '198.51.100.7',
      },
    });
    expect(getClientIpHash(req1)).toBe(getClientIpHash(req2));
    expect(getClientIpHash(req3)).not.toBe(getClientIpHash(req1));
  });

  it('enforces strict CSRF & Same-Origin checks', () => {
    const goodSameOrigin = makeReq('https://app.example.com/api/admin/login', {
      method: 'POST',
      headers: {
        host: 'app.example.com',
        origin: 'https://app.example.com',
        'x-forwarded-proto': 'https',
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(checkSameOrigin(goodSameOrigin)).toBe(true);

    const crossSiteFetch = makeReq('https://app.example.com/api/admin/login', {
      method: 'POST',
      headers: {
        host: 'app.example.com',
        origin: 'https://app.example.com',
        'sec-fetch-site': 'cross-site',
      },
    });
    expect(checkSameOrigin(crossSiteFetch)).toBe(false);

    const nullOrigin = makeReq('https://app.example.com/api/admin/login', {
      method: 'POST',
      headers: { host: 'app.example.com', origin: 'null' },
    });
    expect(checkSameOrigin(nullOrigin)).toBe(false);

    const evilOrigin = makeReq('https://app.example.com/api/admin/login', {
      method: 'POST',
      headers: { host: 'app.example.com', origin: 'https://evil.example' },
    });
    expect(checkSameOrigin(evilOrigin)).toBe(false);

    const evilReferer = makeReq('https://app.example.com/api/admin/login', {
      method: 'POST',
      headers: { host: 'app.example.com', referer: 'https://evil.example/phish' },
    });
    expect(checkSameOrigin(evilReferer)).toBe(false);

    const downgradeHttp = makeReq('https://app.example.com/api/admin/login', {
      method: 'POST',
      headers: {
        host: 'app.example.com',
        origin: 'http://app.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(checkSameOrigin(downgradeHttp)).toBe(false);
  });

  it('rejects non-JSON Content-Type (415) and oversized bodies (413) in parseJsonBody', async () => {
    const schema = z.object({ name: z.string() });

    const formReq = makeReq('https://example.com/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'name=attacker',
    });
    const formRes = await parseJsonBody(formReq, schema);
    expect(formRes).toMatchObject({ ok: false, status: 415 });

    const hugeReq = makeReq('https://example.com/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'a'.repeat(5000) }),
    });
    const hugeRes = await parseJsonBody(hugeReq, schema, { maxBytes: 1024 });
    expect(hugeRes).toMatchObject({ ok: false, status: 413 });

    const validReq = makeReq('https://example.com/api/test', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Alice' }),
    });
    const validRes = await parseJsonBody(validReq, schema, { maxBytes: 1024 });
    expect(validRes).toEqual({ ok: true, data: { name: 'Alice' } });
  });

  it('handles concurrent atomic rate limit increments without race loss', async () => {
    const counts = await Promise.all(
      Array.from({ length: 10 }, () => incrementRateLimit('atomic-test', 60_000, ctx))
    );
    expect(Math.max(...counts)).toBe(10);
    expect(new Set(counts).size).toBe(10);

    const statuses = await Promise.all(
      Array.from({ length: 5 }, () => consumeRateLimit('consume-test', 3, 60_000, ctx))
    );
    expect(statuses.filter((s) => s.allowed).length).toBe(3);
    expect(statuses.filter((s) => !s.allowed).length).toBe(2);
  });

  it('blocks distributed IP rotation against a single participant recovery code', async () => {
    await openEventAndGenerateDerangement('live', ctx);
    const pRes = await ctx.client.execute({
      sql: 'SELECT id FROM participants WHERE mode = ? ORDER BY sort_order ASC LIMIT 1',
      args: ['live'],
    });
    const targetId = String(pRes.rows[0].id);
    await claimDraw(
      { mode: 'live', participantId: targetId, existingSession: null, existingPendingTicket: null },
      ctx
    );

    // 15 wrong attempts across 15 distinct IP hashes lock out the target globally
    for (let i = 0; i < 15; i++) {
      await expect(
        recoverWithCode(
          { mode: 'live', participantId: targetId, rawCode: 'WRONG-0000-0000', ipHash: `ip-${i}` },
          ctx
        )
      ).rejects.toMatchObject({ code: 'INVALID_CODE', status: 401 });
    }

    await expect(
      recoverWithCode(
        { mode: 'live', participantId: targetId, rawCode: 'WRONG-0000-0000', ipHash: 'brand-new-ip' },
        ctx
      )
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });
  });

  it('uses constant-time comparisons for admin credentials', async () => {
    expect(timingSafeEqualString('admin', 'admin')).toBe(true);
    expect(timingSafeEqualString('admin', 'admin2')).toBe(false);
    expect(await verifyAdminPassword('StrongTestPassword!99')).toBe(true);
    expect(await verifyAdminPassword('short')).toBe(false);
    expect(await verifyAdminPassword('WrongTestPassword!99')).toBe(false);
  });

  it('sanitizes unsafe URLs and prevents CRLF injection in ICS calendar output', () => {
    expect(isSafeHttpUrl('https://maps.google.com/?q=Pinewood')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:3000/audio.mp3')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('https://user:pass@example.com')).toBe(false);
    expect(isSafeHttpUrl('https://example.com\r\nX-Injected: true')).toBe(false);
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(isSafeIanaTimezone('Asia/Ho_Chi_Minh')).toBe(true);
    expect(isSafeIanaTimezone('UTC\r\nSUMMARY:HACKED')).toBe(false);

    const ics = buildIcsContent({
      eventName: 'Winter Gathering',
      eventDate: '2026-12-23',
      startTime: '18:00',
      endTime: '21:00',
      timezone: 'UTC\r\nSUMMARY:INJECTED',
      venueName: 'Pinewood Bistro',
      venueAddress: '',
      mapsUrl: 'javascript:alert(1)',
      mapsEmbedQuery: 'Pinewood Bistro',
      giftBudgetVnd: 150000,
      dressCode: '',
      description: '',
      notes: '',
    });
    expect(ics).toContain('TZID:Asia/Ho_Chi_Minh');
    expect(ics).not.toContain('SUMMARY:INJECTED');
    expect(ics).not.toContain('javascript:');
  });
});
