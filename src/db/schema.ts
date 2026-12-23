import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';

export type AppMode = 'live' | 'sandbox';
export type EventStatus = 'draft' | 'open' | 'closed' | 'archived';

export const eventConfig = sqliteTable('event_config', {
  mode: text('mode').$type<AppMode>().primaryKey(),
  status: text('status').$type<EventStatus>().notNull().default('draft'),
  eventRound: integer('event_round').notNull().default(1),
  siteTitle: text('site_title').notNull().default('Merry Little Secrets'),
  welcomeHeadline: text('welcome_headline').notNull().default('Merry Christmas'),
  welcomeSubtext: text('welcome_subtext')
    .notNull()
    .default('Who will you bring holiday joy to this Christmas?'),
  eventName: text('event_name').notNull().default('Winter Holiday Gift Exchange'),
  eventDate: text('event_date').notNull().default('2026-12-23'),
  startTime: text('start_time').notNull().default('18:00'),
  endTime: text('end_time').notNull().default('21:00'),
  timezone: text('timezone').notNull().default('Asia/Ho_Chi_Minh'),
  venueName: text('venue_name').notNull().default('Pinewood Winter Bistro'),
  venueAddress: text('venue_address').notNull().default('123 Evergreen Lane'),
  mapsUrl: text('maps_url').notNull().default('https://maps.google.com/?q=Pinewood+Winter+Bistro'),
  mapsEmbedQuery: text('maps_embed_query').notNull().default('Pinewood Winter Bistro'),
  giftBudgetVnd: integer('gift_budget_vnd').notNull().default(150000),
  dressCode: text('dress_code').notNull().default('Cozy Festive Sweater'),
  description: text('description').notNull().default(''),
  notes: text('notes').notNull().default(''),
  musicEnabledDefault: integer('music_enabled_default', { mode: 'boolean' }).notNull().default(true),
  customAudioUrl: text('custom_audio_url'),
  animationsEnabledDefault: integer('animations_enabled_default', { mode: 'boolean' })
    .notNull()
    .default(true),
  openedAt: integer('opened_at'),
  closedAt: integer('closed_at'),
  updatedAt: integer('updated_at').notNull(),
});

export const participants = sqliteTable(
  'participants',
  {
    id: text('id').primaryKey(),
    mode: text('mode').$type<AppMode>().notNull(),
    fullName: text('full_name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    characterConfigJson: text('character_config_json').notNull(),
    hasDrawn: integer('has_drawn', { mode: 'boolean' }).notNull().default(false),
    drawnAt: integer('drawn_at'),
    ticketConfirmed: integer('ticket_confirmed', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [uniqueIndex('participants_mode_name_idx').on(table.mode, table.fullName)]
);

export const assignments = sqliteTable(
  'assignments',
  {
    id: text('id').primaryKey(),
    mode: text('mode').$type<AppMode>().notNull(),
    giverId: text('giver_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    unclaimedRecipientEnc: text('unclaimed_recipient_enc'),
    unclaimedRecipientTag: text('unclaimed_recipient_tag'),
    adminRecipientEnc: text('admin_recipient_enc'),
    sealedRecipientCt: text('sealed_recipient_ct'),
    sealedIv: text('sealed_iv'),
    sealedTag: text('sealed_tag'),
    sealSalt: text('seal_salt'),
    authSalt: text('auth_salt'),
    recoveryCodeHash: text('recovery_code_hash'),
    claimedAt: integer('claimed_at'),
  },
  (table) => [
    uniqueIndex('assignments_mode_giver_idx').on(table.mode, table.giverId),
    uniqueIndex('assignments_mode_unclaimed_tag_idx').on(table.mode, table.unclaimedRecipientTag),
  ]
);

export const participantSessions = sqliteTable('participant_sessions', {
  id: text('id').primaryKey(),
  mode: text('mode').$type<AppMode>().notNull(),
  eventRound: integer('event_round').notNull(),
  participantId: text('participant_id')
    .notNull()
    .references(() => participants.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export const adminSessions = sqliteTable('admin_sessions', {
  id: text('id').primaryKey(),
  tokenHash: text('token_hash').notNull(),
  username: text('username').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
});

export const rateLimits = sqliteTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  windowResetAt: integer('window_reset_at').notNull(),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  mode: text('mode').$type<AppMode>().notNull(),
  actorType: text('actor_type').$type<'admin' | 'system'>().notNull(),
  action: text('action').notNull(),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: integer('created_at').notNull(),
});
