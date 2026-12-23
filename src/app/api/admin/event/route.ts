import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { eventConfig } from '@/db/schema';
import { isSafeHttpUrl, isSafeIanaTimezone } from '@/lib/url-safety';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';
import { parseJsonBody } from '@/server/request-guard';

const UpdateEventSchema = z.object({
  siteTitle: z.string().trim().min(1).max(120).optional(),
  welcomeHeadline: z.string().trim().min(1).max(120).optional(),
  welcomeSubtext: z.string().trim().min(1).max(240).optional(),
  eventName: z.string().trim().min(1).max(160).optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .refine(isSafeIanaTimezone, 'Invalid timezone.')
    .optional(),
  venueName: z.string().trim().max(200).optional(),
  venueAddress: z.string().trim().max(300).optional(),
  mapsUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || isSafeHttpUrl(v), 'Maps URL must use http:// or https://.')
    .optional(),
  mapsEmbedQuery: z.string().trim().max(300).optional(),
  giftBudgetVnd: z.number().int().min(0).max(100000000).optional(),
  dressCode: z.string().trim().max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(1000).optional(),
  musicEnabledDefault: z.boolean().optional(),
  customAudioUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || isSafeHttpUrl(v), 'Audio URL must use http:// or https://.')
    .nullable()
    .optional(),
  animationsEnabledDefault: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const body = await parseJsonBody(req, UpdateEventSchema, {
    maxBytes: 16384,
    errorMessage: 'Invalid event configuration.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = body.data;
  const { db } = getDbContext();
  await db
    .update(eventConfig)
    .set({
      ...parsed,
      customAudioUrl:
        parsed.customAudioUrl === '' ? null : parsed.customAudioUrl,
      updatedAt: Date.now(),
    })
    .where(eq(eventConfig.mode, 'live'));

  await logAudit('live', 'admin', 'event_config_updated', {
    fields: Object.keys(parsed),
  });

  const updated = await getPublicEventConfig('live');
  return NextResponse.json({ ok: true, event: updated });
}
