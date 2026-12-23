import crypto from 'node:crypto';
import { getDbContext, type DbContext } from '@/db';
import {
  DEFAULT_REAL_EVENT_CONFIG,
  SEED_PARTICIPANT_NAMES,
  getSeedCharacterPreset,
} from '@/db/seed-data';
import { normalizeVietnamese } from '@/lib/vietnamese';
import { resetSandboxFromLive } from '@/server/vault/assignments-vault';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS event_config (
    mode TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'draft',
    event_round INTEGER NOT NULL DEFAULT 1,
    site_title TEXT NOT NULL DEFAULT 'Merry Little Secrets',
    welcome_headline TEXT NOT NULL DEFAULT 'Merry Christmas',
    welcome_subtext TEXT NOT NULL DEFAULT 'Who will you bring holiday joy to this Christmas?',
    event_name TEXT NOT NULL DEFAULT 'Winter Holiday Gift Exchange',
    event_date TEXT NOT NULL DEFAULT '2026-12-23',
    start_time TEXT NOT NULL DEFAULT '18:00',
    end_time TEXT NOT NULL DEFAULT '21:00',
    timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    venue_name TEXT NOT NULL DEFAULT 'Pinewood Winter Bistro',
    venue_address TEXT NOT NULL DEFAULT '123 Evergreen Lane',
    maps_url TEXT NOT NULL DEFAULT 'https://maps.google.com/?q=Pinewood+Winter+Bistro',
    maps_embed_query TEXT NOT NULL DEFAULT 'Pinewood Winter Bistro',
    gift_budget_vnd INTEGER NOT NULL DEFAULT 150000,
    dress_code TEXT NOT NULL DEFAULT 'Cozy Festive Sweater',
    description TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    music_enabled_default INTEGER NOT NULL DEFAULT 1,
    custom_audio_url TEXT,
    animations_enabled_default INTEGER NOT NULL DEFAULT 1,
    opened_at INTEGER,
    closed_at INTEGER,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    full_name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    character_config_json TEXT NOT NULL,
    has_drawn INTEGER NOT NULL DEFAULT 0,
    drawn_at INTEGER,
    ticket_confirmed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS participants_mode_name_idx ON participants (mode, full_name)`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    giver_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    unclaimed_recipient_enc TEXT,
    unclaimed_recipient_tag TEXT,
    admin_recipient_enc TEXT,
    sealed_recipient_ct TEXT,
    sealed_iv TEXT,
    sealed_tag TEXT,
    seal_salt TEXT,
    auth_salt TEXT,
    recovery_code_hash TEXT,
    claimed_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS assignments_mode_giver_idx ON assignments (mode, giver_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS assignments_mode_unclaimed_tag_idx ON assignments (mode, unclaimed_recipient_tag)`,
  `CREATE TABLE IF NOT EXISTS participant_sessions (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    event_round INTEGER NOT NULL,
    participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL,
    username TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    window_reset_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    actor_type TEXT NOT NULL,
    action TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL
  )`,
];

const globalForInit = globalThis as unknown as {
  __mlsInitPromise?: Promise<void>;
};

export async function initializeDatabase(ctx: DbContext = getDbContext()): Promise<void> {
  // Fast-path: existing databases with both live and sandbox config rows are never modified.
  try {
    const fastCheck = await ctx.client.execute({
      sql: `SELECT COUNT(*) AS cfg_count FROM event_config WHERE mode IN ('live', 'sandbox')`,
      args: [],
    });
    if (fastCheck.rows[0] && Number(fastCheck.rows[0].cfg_count) >= 2) {
      return;
    }
  } catch {
    // Tables not yet initialized — fall through to full setup.
  }

  try {
    await ctx.client.execute('PRAGMA foreign_keys = ON');
    await ctx.client.execute('PRAGMA journal_mode = WAL');
  } catch {
    // Remote libsql/Turso may ignore PRAGMA journal_mode.
  }

  for (const sql of SCHEMA_STATEMENTS) {
    await ctx.client.execute(sql);
  }

  try {
    await ctx.client.execute('ALTER TABLE assignments ADD COLUMN admin_recipient_enc TEXT');
  } catch {
    // Column already exists.
  }
  await ctx.client.execute(
    'UPDATE assignments SET admin_recipient_enc = unclaimed_recipient_enc WHERE admin_recipient_enc IS NULL AND unclaimed_recipient_enc IS NOT NULL'
  );

  const liveCfgRes = await ctx.client.execute({
    sql: 'SELECT mode FROM event_config WHERE mode = ? LIMIT 1',
    args: ['live'],
  });

  if (liveCfgRes.rows.length === 0) {
    const now = Date.now();
    const cfg = DEFAULT_REAL_EVENT_CONFIG;
    await ctx.client.execute({
      sql: `INSERT INTO event_config (
              mode, status, event_round, site_title, welcome_headline, welcome_subtext,
              event_name, event_date, start_time, end_time, timezone,
              venue_name, venue_address, maps_url, maps_embed_query, gift_budget_vnd,
              dress_code, description, notes, music_enabled_default, custom_audio_url,
              animations_enabled_default, opened_at, closed_at, updated_at
            ) VALUES ('live', 'draft', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?)`,
      args: [
        cfg.siteTitle,
        cfg.welcomeHeadline,
        cfg.welcomeSubtext,
        cfg.eventName,
        cfg.eventDate,
        cfg.startTime,
        cfg.endTime,
        cfg.timezone,
        cfg.venueName,
        cfg.venueAddress,
        cfg.mapsUrl,
        cfg.mapsEmbedQuery,
        cfg.giftBudgetVnd,
        cfg.dressCode,
        cfg.description,
        cfg.notes,
        cfg.musicEnabledDefault ? 1 : 0,
        cfg.customAudioUrl,
        cfg.animationsEnabledDefault ? 1 : 0,
        now,
      ],
    });

    for (let i = 0; i < SEED_PARTICIPANT_NAMES.length; i++) {
      const fullName = SEED_PARTICIPANT_NAMES[i];
      await ctx.client.execute({
        sql: `INSERT INTO participants (id, mode, full_name, normalized_name, sort_order, character_config_json, has_drawn, ticket_confirmed, created_at, updated_at)
              VALUES (?, 'live', ?, ?, ?, ?, 0, 0, ?, ?)`,
        args: [
          crypto.randomUUID(),
          fullName,
          normalizeVietnamese(fullName),
          i + 1,
          getSeedCharacterPreset(i),
          now,
          now,
        ],
      });
    }
  }

  const sbCfgRes = await ctx.client.execute({
    sql: 'SELECT mode FROM event_config WHERE mode = ? LIMIT 1',
    args: ['sandbox'],
  });

  if (sbCfgRes.rows.length === 0) {
    await resetSandboxFromLive(ctx);
  }
}

export async function ensureDatabaseInitialized(): Promise<void> {
  if (!globalForInit.__mlsInitPromise) {
    globalForInit.__mlsInitPromise = initializeDatabase().catch((err) => {
      globalForInit.__mlsInitPromise = undefined;
      throw err;
    });
  }
  return globalForInit.__mlsInitPromise;
}
