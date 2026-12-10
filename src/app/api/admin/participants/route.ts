import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDbContext } from '@/db';
import { ensureDatabaseInitialized } from '@/db/init';
import { participants } from '@/db/schema';
import { getSeedCharacterPreset } from '@/db/seed-data';
import { normalizeVietnamese } from '@/lib/vietnamese';
import { logAudit } from '@/server/audit';
import { checkSameOrigin, getAuthenticatedAdmin } from '@/server/auth';
import { getPublicParticipants } from '@/server/queries';
import { addLatecomerWithZeroLeak, VaultError } from '@/server/vault/assignments-vault';

const CreateParticipantSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập tên thành viên.').max(80),
  characterConfigJson: z.string().optional(),
});

export async function GET(req: NextRequest) {
  await ensureDatabaseInitialized();
  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Chưa đăng nhập quản trị viên.' }, { status: 401 });
  }

  const list = await getPublicParticipants('live');
  return NextResponse.json({ participants: list });
}

export async function POST(req: NextRequest) {
  await ensureDatabaseInitialized();
  if (!checkSameOrigin(req)) {
    return NextResponse.json({ error: 'Yêu cầu không hợp lệ.' }, { status: 403 });
  }

  const admin = await getAuthenticatedAdmin(req);
  if (!admin) {
    return NextResponse.json({ error: 'Chưa đăng nhập quản trị viên.' }, { status: 401 });
  }

  let parsed: z.infer<typeof CreateParticipantSchema>;
  try {
    parsed = CreateParticipantSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: 'Tên thành viên chưa hợp lệ.' }, { status: 400 });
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
      { error: `Thành viên “${parsed.fullName}” đã có trong danh sách rồi.` },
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
    return NextResponse.json({ error: 'Không thể thêm thành viên mới.' }, { status: 500 });
  }
}
