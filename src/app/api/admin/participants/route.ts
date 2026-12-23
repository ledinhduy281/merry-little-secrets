import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { CharacterConfigSchema } from '@/components/characters/schema';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { participants } from '@/db/schema';
import { getSeedCharacterPreset } from '@/db/seed-data';
import { normalizeVietnamese } from '@/lib/vietnamese';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { getPublicParticipants } from '@/server/queries';
import { parseJsonBody } from '@/server/request-guard';
import { addLatecomerWithZeroLeak, VaultError } from '@/server/vault/assignments-vault';

const CreateParticipantSchema = z.object({
  fullName: z.string().trim().min(1, 'Please enter a participant name.').max(80),
  characterConfigJson: z.string().max(4096).optional(),
});

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();
  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const list = await getPublicParticipants('live');
  return NextResponse.json({ participants: list });
}

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  }

  const body = await parseJsonBody(req, CreateParticipantSchema, {
    maxBytes: 16384,
    errorMessage: 'Invalid participant name.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;

  if (parsed.characterConfigJson !== undefined) {
    try {
      CharacterConfigSchema.parse(JSON.parse(parsed.characterConfigJson));
    } catch {
      return NextResponse.json({ error: 'Invalid character configuration.' }, { status: 400 });
    }
  }

  const { db } = getDbContext();
  const existing = await db
    .select({ id: participants.id, fullName: participants.fullName })
    .from(participants)
    .where(eq(participants.mode, 'live'));

  const duplicate = existing.find(
    (p) => p.fullName.toLowerCase() === parsed.fullName.toLowerCase()
  );
  if (duplicate) {
    return NextResponse.json(
      { error: `Participant "${parsed.fullName}" is already on the roster.` },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  const sortOrder = existing.length + 1;
  const characterConfigJson =
    parsed.characterConfigJson || getSeedCharacterPreset(existing.length);

  try {
    await addLatecomerWithZeroLeak('live', {
      id,
      fullName: parsed.fullName,
      normalizedName: normalizeVietnamese(parsed.fullName),
      sortOrder,
      characterConfigJson,
    });

    await logAudit('live', 'admin', 'participant_added', {
      participantId: id,
      fullName: parsed.fullName,
    });

    const list = await getPublicParticipants('live');
    return NextResponse.json({ ok: true, id, participants: list }, { status: 201 });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to add new participant.' }, { status: 500 });
  }
}
