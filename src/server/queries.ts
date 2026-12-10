import { asc, desc, eq } from 'drizzle-orm';
import { getDbContext, type DbContext } from '@/db';
import { auditLogs, eventConfig, participants, type AppMode, type EventStatus } from '@/db/schema';
import { compareVietnameseNames } from '@/lib/vietnamese';

export interface PublicEventConfigDto {
  mode: AppMode;
  status: EventStatus;
  eventRound: number;
  siteTitle: string;
  welcomeHeadline: string;
  welcomeSubtext: string;
  eventName: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
  mapsEmbedQuery: string;
  giftBudgetVnd: number;
  dressCode: string;
  description: string;
  notes: string;
  musicEnabledDefault: boolean;
  customAudioUrl: string | null;
  animationsEnabledDefault: boolean;
}

export interface PublicParticipantDto {
  id: string;
  fullName: string;
  normalizedName: string;
  sortOrder: number;
  characterConfigJson: string;
  hasDrawn: boolean;
}

export async function getPublicEventConfig(
  mode: AppMode,
  ctx: DbContext = getDbContext()
): Promise<PublicEventConfigDto | null> {
  const rows = await ctx.db
    .select()
    .from(eventConfig)
    .where(eq(eventConfig.mode, mode))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  return {
    mode: row.mode,
    status: row.status,
    eventRound: row.eventRound,
    siteTitle: row.siteTitle,
    welcomeHeadline: row.welcomeHeadline,
    welcomeSubtext: row.welcomeSubtext,
    eventName: row.eventName,
    eventDate: row.eventDate,
    startTime: row.startTime,
    endTime: row.endTime,
    timezone: row.timezone,
    venueName: row.venueName,
    venueAddress: row.venueAddress,
    mapsUrl: row.mapsUrl,
    mapsEmbedQuery: row.mapsEmbedQuery,
    giftBudgetVnd: row.giftBudgetVnd,
    dressCode: row.dressCode,
    description: row.description,
    notes: row.notes,
    musicEnabledDefault: row.musicEnabledDefault,
    customAudioUrl: row.customAudioUrl,
    animationsEnabledDefault: row.animationsEnabledDefault,
  };
}

export async function getPublicParticipants(
  mode: AppMode,
  ctx: DbContext = getDbContext()
): Promise<PublicParticipantDto[]> {
  const rows = await ctx.db
    .select({
      id: participants.id,
      fullName: participants.fullName,
      normalizedName: participants.normalizedName,
      sortOrder: participants.sortOrder,
      characterConfigJson: participants.characterConfigJson,
      hasDrawn: participants.hasDrawn,
    })
    .from(participants)
    .where(eq(participants.mode, mode))
    .orderBy(asc(participants.sortOrder), asc(participants.createdAt));

  return rows.sort((a, b) => compareVietnameseNames(a.fullName, b.fullName));
}

export async function getRecentAuditLogs(
  mode: AppMode,
  limit = 40,
  ctx: DbContext = getDbContext()
) {
  return ctx.db
    .select({
      id: auditLogs.id,
      mode: auditLogs.mode,
      actorType: auditLogs.actorType,
      action: auditLogs.action,
      metadataJson: auditLogs.metadataJson,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(eq(auditLogs.mode, mode))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
