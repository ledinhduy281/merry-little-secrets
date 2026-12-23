import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { assignments, eventConfig, participants } from '@/db/schema';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { getPublicEventConfig } from '@/server/queries';
import { parseJsonBody } from '@/server/request-guard';
import {
  openEventAndGenerateDerangement,
  resetEvent,
  VaultError,
} from '@/server/vault/assignments-vault';

const LifecycleSchema = z.object({
  action: z.enum(['open', 'revert_to_draft', 'close', 'reopen', 'archive', 'reset']),
  confirmText: z.string().optional(),
});

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const body = await parseJsonBody(req, LifecycleSchema, {
    maxBytes: 4096,
    errorMessage: 'Invalid lifecycle action.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const { db } = getDbContext();
  const current = await getPublicEventConfig('live');
  if (!current) {
    return NextResponse.json({ error: 'Event configuration not found.' }, { status: 500 });
  }

  try {
    if (parsed.action === 'open') {
      const result = await openEventAndGenerateDerangement('live');
      await logAudit('live', 'admin', 'event_opened', result);
    } else if (parsed.action === 'revert_to_draft') {
      if (current.status !== 'open') {
        return NextResponse.json(
          { error: 'Can only return to Draft while the event is open.' },
          { status: 409 }
        );
      }
      const drawn = await db
        .select({ id: participants.id })
        .from(participants)
        .where(and(eq(participants.mode, 'live'), eq(participants.hasDrawn, true)))
        .limit(1);

      if (drawn.length > 0) {
        return NextResponse.json(
          {
            error:
              'Participants have already drawn, so the event cannot return to Draft. Use Reset Event to start a new round.',
          },
          { status: 409 }
        );
      }

      await db.delete(assignments).where(eq(assignments.mode, 'live'));
      await db
        .update(eventConfig)
        .set({ status: 'draft', openedAt: null, updatedAt: Date.now() })
        .where(eq(eventConfig.mode, 'live'));
      await logAudit('live', 'admin', 'event_reverted_to_draft', {});
    } else if (parsed.action === 'close') {
      if (current.status !== 'open') {
        return NextResponse.json(
          { error: 'Can only close an event that is currently open.' },
          { status: 409 }
        );
      }
      await db
        .update(eventConfig)
        .set({ status: 'closed', closedAt: Date.now(), updatedAt: Date.now() })
        .where(eq(eventConfig.mode, 'live'));
      await logAudit('live', 'admin', 'event_closed', {});
    } else if (parsed.action === 'reopen') {
      if (current.status !== 'closed') {
        return NextResponse.json(
          { error: 'Can only reopen an event that is currently closed.' },
          { status: 409 }
        );
      }
      await db
        .update(eventConfig)
        .set({ status: 'open', closedAt: null, updatedAt: Date.now() })
        .where(eq(eventConfig.mode, 'live'));
      await logAudit('live', 'admin', 'event_reopened', {});
    } else if (parsed.action === 'archive') {
      await db
        .update(eventConfig)
        .set({ status: 'archived', updatedAt: Date.now() })
        .where(eq(eventConfig.mode, 'live'));
      await logAudit('live', 'admin', 'event_archived', {});
    } else if (parsed.action === 'reset') {
      if (parsed.confirmText?.trim().toUpperCase() !== 'RESET') {
        return NextResponse.json(
          { error: 'Please type RESET exactly to confirm resetting all draws.' },
          { status: 400 }
        );
      }
      const res = await resetEvent('live');
      await logAudit('live', 'admin', 'event_reset', res);
    }

    const updated = await getPublicEventConfig('live');
    return NextResponse.json({ ok: true, event: updated });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to update event status.' }, { status: 500 });
  }
}
