import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CharacterConfigSchema } from '@/components/characters/schema';
import { ensureDatabaseInitialized } from '@/db/init';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { parseJsonBody } from '@/server/request-guard';
import {
  spliceParticipantBetweenPair,
  VaultError,
} from '@/server/vault/assignments-vault';

export const dynamic = 'force-dynamic';

const BodySchema = z.object({
  mode: z.enum(['live', 'sandbox']).default('live'),
  fullName: z.string().trim().min(1).max(80),
  characterConfigJson: z.string().min(2).max(4096),
  giverId: z.string().uuid(),
  recipientId: z.string().uuid(),
  reopenEventIfClosed: z.boolean().optional(),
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

  const body = await parseJsonBody(req, BodySchema, {
    maxBytes: 16384,
    errorMessage: 'Invalid splice-in payload.',
  });
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  const parsed = body.data;
  try {
    const validated = CharacterConfigSchema.parse(JSON.parse(parsed.characterConfigJson));
    parsed.characterConfigJson = JSON.stringify(validated);
  } catch {
    return NextResponse.json({ error: 'Invalid character configuration.' }, { status: 400 });
  }

  try {
    const result = await spliceParticipantBetweenPair(parsed.mode, {
      fullName: parsed.fullName,
      characterConfigJson: parsed.characterConfigJson,
      giverId: parsed.giverId,
      recipientId: parsed.recipientId,
      reopenEventIfClosed: parsed.reopenEventIfClosed,
    });
    await logAudit(parsed.mode, 'admin', 'admin_participant_spliced_between', {
      participantId: result.participantId,
      fullName: result.fullName,
      totalParticipants: result.totalParticipants,
      eventStatus: result.eventStatus,
    });
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof VaultError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Unable to splice in the new participant right now.' },
      { status: 500 }
    );
  }
}
