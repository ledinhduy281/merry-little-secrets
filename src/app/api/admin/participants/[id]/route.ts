import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { CharacterConfigSchema } from '@/components/characters/schema';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { participants } from '@/db/schema';
import { normalizeVietnamese } from '@/lib/vietnamese';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { getPublicParticipants } from '@/server/queries';
import { parseJsonBody } from '@/server/request-guard';
import { removeParticipantBlindly, VaultError } from '@/server/vault/assignments-vault';

const PatchParticipantSchema = z.object({
  fullName: z.string().trim().min(1).max(80).optional(),
  characterConfigJson: z.string().min(2).max(4096).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await parseJsonBody(req, PatchParticipantSchema, {
    maxBytes: 16384,
    errorMessage: 'Invalid participant update payload.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  const { db } = getDbContext();
  const targetRows = await db
    .select()
    .from(participants)
    .where(and(eq(participants.id, id), eq(participants.mode, 'live')))
    .limit(1);

  if (targetRows.length === 0) {
    return NextResponse.json({ error: 'Participant not found.' }, { status: 404 });
  }

  const updateFields: Record<string, unknown> = { updatedAt: Date.now() };
  if (parsed.fullName !== undefined) {
    updateFields.fullName = parsed.fullName;
    updateFields.normalizedName = normalizeVietnamese(parsed.fullName);
  }
  if (parsed.characterConfigJson !== undefined) {
    try {
      const validated = CharacterConfigSchema.parse(JSON.parse(parsed.characterConfigJson));
      updateFields.characterConfigJson = JSON.stringify(validated);
    } catch {
      return NextResponse.json({ error: 'Invalid character configuration.' }, { status: 400 });
    }
  }

  try {
    await db
      .update(participants)
      .set(updateFields)
      .where(and(eq(participants.id, id), eq(participants.mode, 'live')));
  } catch {
    return NextResponse.json(
      { error: 'A participant with that name already exists.' },
      { status: 409 }
    );
  }

  await logAudit('live', 'admin', 'participant_updated', {
    participantId: id,
    fields: Object.keys(parsed),
  });

  const list = await getPublicParticipants('live');
  return NextResponse.json({ ok: true, participants: list });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    await removeParticipantBlindly('live', id);
    await logAudit('live', 'admin', 'participant_removed', { participantId: id });
    const list = await getPublicParticipants('live');
    return NextResponse.json({ ok: true, participants: list });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to delete this participant.' }, { status: 500 });
  }
}
