import crypto from 'node:crypto';
import { DEFAULT_CHARACTER_PRESETS } from '@/components/characters/presets';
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
    welcome_subtext TEXT NOT NULL DEFAULT 'Giáng sinh này, bạn sẽ mang niềm vui đến cho ai?',
    event_name TEXT NOT NULL DEFAULT 'Tiệc Giáng Sinh ETE',
    event_date TEXT NOT NULL DEFAULT '2026-12-23',
    start_time TEXT NOT NULL DEFAULT '11:00',
    end_time TEXT NOT NULL DEFAULT '14:00',
    timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    venue_name TEXT NOT NULL DEFAULT 'Cửu Vân Long Premium - Vincom Thủ Đức',
    venue_address TEXT NOT NULL DEFAULT '',
    maps_url TEXT NOT NULL DEFAULT 'https://maps.app.goo.gl/Wi5r87wztgiFonkT7',
    maps_embed_query TEXT NOT NULL DEFAULT 'Cửu Vân Long Premium - Vincom Thủ Đức',
    gift_budget_vnd INTEGER NOT NULL DEFAULT 150000,
    dress_code TEXT NOT NULL DEFAULT '',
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
  const LATEST_MIGRATION_MARKER = 'migration_char_presets_2026_12_v10';
  try {
    const fastCheck = await ctx.client.execute({
      sql: `SELECT
              (SELECT COUNT(*) FROM event_config WHERE mode IN ('live', 'sandbox')) AS cfg_count,
              (SELECT COUNT(*) FROM audit_logs WHERE mode = 'live' AND action = ?) AS mig_count`,
      args: [LATEST_MIGRATION_MARKER],
    });
    const row = fastCheck.rows[0];
    if (row && Number(row.cfg_count) >= 2 && Number(row.mig_count) >= 1) {
      return;
    }
  } catch {
    // Tables not yet initialized — fall through to full setup
  }

  try {
    await ctx.client.execute('PRAGMA foreign_keys = ON');
    await ctx.client.execute('PRAGMA journal_mode = WAL');
  } catch {
    // Remote libsql/Turso may ignore PRAGMA journal_mode
  }

  for (const sql of SCHEMA_STATEMENTS) {
    await ctx.client.execute(sql);
  }

  try {
    await ctx.client.execute('ALTER TABLE assignments ADD COLUMN admin_recipient_enc TEXT');
  } catch {
    // Column already exists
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

  const presetMigrationMarker = 'migration_char_presets_2026_12_v2';
  const migRes = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarker],
  });
  if (migRes.rows.length === 0) {
    const targets = ['Tiến Duy', 'Thành Đạt', 'Lan Hương', 'Bình Minh', 'Bích Thảo'];
    const migratedAt = Date.now();
    for (const fullName of targets) {
      const idx = SEED_PARTICIPANT_NAMES.indexOf(fullName);
      if (idx >= 0) {
        await ctx.client.execute({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE full_name = ?',
          args: [getSeedCharacterPreset(idx), migratedAt, fullName],
        });
      }
    }
    await ctx.client.execute({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarker,
        JSON.stringify({ updated: targets }),
        migratedAt,
      ],
    });
  }

  const presetMigrationMarkerV3 = 'migration_char_presets_2026_12_v3';
  const migResV3 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV3],
  });
  if (migResV3.rows.length === 0) {
    const idx = SEED_PARTICIPANT_NAMES.indexOf('Cát Tường');
    const migratedAt = Date.now();
    if (idx >= 0) {
      await ctx.client.execute({
        sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE full_name = ?',
        args: [getSeedCharacterPreset(idx), migratedAt, 'Cát Tường'],
      });
    }
    await ctx.client.execute({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV3,
        JSON.stringify({ updated: ['Cát Tường'] }),
        migratedAt,
      ],
    });
  }

  const presetMigrationMarkerV4 = 'migration_char_presets_2026_12_v4';
  const migResV4 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV4],
  });
  if (migResV4.rows.length === 0) {
    const idx = SEED_PARTICIPANT_NAMES.indexOf('Thành Đạt');
    const migratedAt = Date.now();
    if (idx >= 0) {
      await ctx.client.execute({
        sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE full_name = ?',
        args: [getSeedCharacterPreset(idx), migratedAt, 'Thành Đạt'],
      });
    }
    await ctx.client.execute({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV4,
        JSON.stringify({ updated: ['Thành Đạt'] }),
        migratedAt,
      ],
    });
  }

  const presetMigrationMarkerV5 = 'migration_char_presets_2026_12_v5';
  const migResV5 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV5],
  });
  if (migResV5.rows.length === 0) {
    const targets = ['Thành Đạt', 'Minh Hường', 'Thanh Hiển', 'Trường Vũ', 'Hoàng Việt'];
    const migratedAt = Date.now();
    for (const fullName of targets) {
      const idx = SEED_PARTICIPANT_NAMES.indexOf(fullName);
      if (idx >= 0) {
        await ctx.client.execute({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE full_name = ?',
          args: [getSeedCharacterPreset(idx), migratedAt, fullName],
        });
      }
    }
    await ctx.client.execute({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV5,
        JSON.stringify({ updated: targets }),
        migratedAt,
      ],
    });
  }

  const presetMigrationMarkerV6 = 'migration_char_presets_2026_12_v6';
  const migResV6 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV6],
  });
  if (migResV6.rows.length === 0) {
    const idx = SEED_PARTICIPANT_NAMES.indexOf('Hoàng Việt');
    const migratedAt = Date.now();
    if (idx >= 0) {
      await ctx.client.execute({
        sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE full_name = ?',
        args: [getSeedCharacterPreset(idx), migratedAt, 'Hoàng Việt'],
      });
    }
    await ctx.client.execute({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV6,
        JSON.stringify({ updated: ['Hoàng Việt'] }),
        migratedAt,
      ],
    });
  }

  const presetMigrationMarkerV7 = 'migration_char_presets_2026_12_v7';
  const migResV7 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV7],
  });
  if (migResV7.rows.length === 0) {
    const rowsRes = await ctx.client.execute({
      sql: 'SELECT id, full_name, character_config_json FROM participants',
      args: [],
    });
    const migratedAt = Date.now();
    for (const row of rowsRes.rows) {
      const fullName = String(row.full_name);
      const idx = SEED_PARTICIPANT_NAMES.indexOf(fullName);
      if (idx < 0) continue;
      const targetFootwear = DEFAULT_CHARACTER_PRESETS[idx]?.footwear;
      if (!targetFootwear) continue;
      try {
        const parsed = JSON.parse(String(row.character_config_json)) as Record<string, unknown>;
        parsed.footwear = targetFootwear;
        await ctx.client.execute({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
          args: [JSON.stringify(parsed), migratedAt, String(row.id)],
        });
      } catch {
        await ctx.client.execute({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
          args: [getSeedCharacterPreset(idx), migratedAt, String(row.id)],
        });
      }
    }
    await ctx.client.execute({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV7,
        JSON.stringify({ updated: 'footwear_presets' }),
        migratedAt,
      ],
    });
  }

  const presetMigrationMarkerV8 = 'migration_char_presets_2026_12_v8';
  const migResV8 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV8],
  });
  if (migResV8.rows.length === 0) {
    const petTargets = ['Xuân Quang', 'Phương Giang', 'Trường Vũ'];
    const rowsRes = await ctx.client.execute({
      sql: `SELECT id, full_name, character_config_json FROM participants WHERE full_name IN (${petTargets.map(() => '?').join(', ')})`,
      args: petTargets,
    });
    const migratedAt = Date.now();
    const stmts: Array<{ sql: string; args: Array<string | number> }> = [];
    for (const row of rowsRes.rows) {
      const fullName = String(row.full_name);
      const idx = SEED_PARTICIPANT_NAMES.indexOf(fullName);
      if (idx < 0) continue;
      const targetPet = DEFAULT_CHARACTER_PRESETS[idx]?.petCompanion;
      if (!targetPet) continue;
      try {
        const parsed = JSON.parse(String(row.character_config_json)) as Record<string, unknown>;
        parsed.petCompanion = targetPet;
        stmts.push({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
          args: [JSON.stringify(parsed), migratedAt, String(row.id)],
        });
      } catch {
        stmts.push({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
          args: [getSeedCharacterPreset(idx), migratedAt, String(row.id)],
        });
      }
    }
    stmts.push({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV8,
        JSON.stringify({ updated: petTargets }),
        migratedAt,
      ],
    });
    await ctx.client.batch(stmts, 'write');
  }

  const presetMigrationMarkerV9 = 'migration_char_presets_2026_12_v9';
  const migResV9 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV9],
  });
  if (migResV9.rows.length === 0) {
    const targetName = 'Đình Duy';
    const rowsRes = await ctx.client.execute({
      sql: 'SELECT id, full_name, character_config_json FROM participants WHERE full_name = ?',
      args: [targetName],
    });
    const migratedAt = Date.now();
    const idx = SEED_PARTICIPANT_NAMES.indexOf(targetName);
    const stmts: Array<{ sql: string; args: Array<string | number> }> = [];
    if (idx >= 0) {
      const targetPet = DEFAULT_CHARACTER_PRESETS[idx]?.petCompanion ?? 'whiteTabbyCat';
      for (const row of rowsRes.rows) {
        try {
          const parsed = JSON.parse(String(row.character_config_json)) as Record<string, unknown>;
          parsed.petCompanion = targetPet;
          stmts.push({
            sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
            args: [JSON.stringify(parsed), migratedAt, String(row.id)],
          });
        } catch {
          stmts.push({
            sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
            args: [getSeedCharacterPreset(idx), migratedAt, String(row.id)],
          });
        }
      }
    }
    stmts.push({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV9,
        JSON.stringify({ updated: [targetName] }),
        migratedAt,
      ],
    });
    await ctx.client.batch(stmts, 'write');
  }

  const presetMigrationMarkerV10 = 'migration_char_presets_2026_12_v10';
  const migResV10 = await ctx.client.execute({
    sql: 'SELECT id FROM audit_logs WHERE mode = ? AND action = ? LIMIT 1',
    args: ['live', presetMigrationMarkerV10],
  });
  if (migResV10.rows.length === 0) {
    const targets = ['Tiến Duy', 'Bình Minh'];
    const rowsRes = await ctx.client.execute({
      sql: `SELECT id, full_name, character_config_json FROM participants WHERE full_name IN (${targets.map(() => '?').join(', ')})`,
      args: targets,
    });
    const migratedAt = Date.now();
    const stmts: Array<{ sql: string; args: Array<string | number> }> = [];
    for (const row of rowsRes.rows) {
      const fullName = String(row.full_name);
      const idx = SEED_PARTICIPANT_NAMES.indexOf(fullName);
      if (idx < 0) continue;
      const preset = DEFAULT_CHARACTER_PRESETS[idx];
      if (!preset) continue;
      try {
        const parsed = JSON.parse(String(row.character_config_json)) as Record<string, unknown>;
        parsed.petCompanion = preset.petCompanion;
        if (fullName === 'Tiến Duy' && parsed.accessory === 'threeCats') {
          parsed.accessory = 'none';
        }
        stmts.push({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
          args: [JSON.stringify(parsed), migratedAt, String(row.id)],
        });
      } catch {
        stmts.push({
          sql: 'UPDATE participants SET character_config_json = ?, updated_at = ? WHERE id = ?',
          args: [getSeedCharacterPreset(idx), migratedAt, String(row.id)],
        });
      }
    }
    stmts.push({
      sql: 'INSERT INTO audit_logs (id, mode, actor_type, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      args: [
        crypto.randomUUID(),
        'live',
        'system',
        presetMigrationMarkerV10,
        JSON.stringify({ updated: targets }),
        migratedAt,
      ],
    });
    await ctx.client.batch(stmts, 'write');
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
