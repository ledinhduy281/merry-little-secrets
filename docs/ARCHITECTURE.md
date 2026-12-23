# Architecture & Security Overview

## High-Level Design

`merry-little-secrets` separates **public participant state** from the **encrypted assignment vault**, and isolates **sandbox testing** from the **live event** using a `mode` column (`'live' | 'sandbox'`) across all database tables.

```text
Browser (EN | VI toggle, AudioPlayer, AmbientScene)
  ├── /              → Live participant flow (8 scenes + Self-Avatar Studio)
  ├── /preview       → Isolated sandbox mirror (mode = 'sandbox')
  ├── /admin         → Admin Dashboard (separate HTTP-only admin session)
  └── /api/*
        ├── /public/bootstrap      → Event config + participants (never leaks pairings)
        ├── /draw/*                → Atomic claim, eligibility, code rotation, avatar save
        ├── /recover               → Rate-limited cross-device recovery code decryption
        ├── /event/calendar.ics    → Public gathering calendar export (zero secrets)
        └── /admin/*               → Lifecycle, CRUD, withdraw/splice/reshuffle, single-row reveal
```

## Database Schema (`src/db/schema.ts`)

| Table | Purpose |
| --- | --- |
| `event_config` | One row per `mode` (`live`, `sandbox`) storing event status, round, venue, schedule, budget, and media defaults. |
| `participants` | Roster metadata, normalized search name, character configuration JSON, and draw/ticket status flags. |
| `assignments` | One row per `(mode, giver_id)` storing encrypted unclaimed/admin copies and scrypt/AES-256-GCM sealed participant copies. |
| `participant_sessions` | Hashed HTTP-only session tokens scoped to `(mode, event_round, participant_id)`. |
| `admin_sessions` | Independent hashed HTTP-only sessions for `/admin`. |
| `rate_limits` | Sliding-window brute-force protection for recovery and admin login attempts. |
| `audit_logs` | Non-sensitive lifecycle and operational event history. |

## Secret Santa Invariants & Encryption (`src/server/`)

1. **Cryptographic Derangement (`derangement.ts`)** — Generates a uniformly random permutation with zero fixed points (`giver_id !== recipient_id`) and a strict bijection across the active roster.
2. **Atomic Claims (`assignments-vault.ts`)** — Claiming a draw runs inside a transactional conditional update so concurrent requests for the same participant result in exactly one winner and idempotent retries for the active session.
3. **Recovery Ticket Sealing (`crypto.ts`)** — On draw completion, a cryptographically random ticket (`MERRY-XXXX-XXXX`) is generated:
   - Unclaimed server copy (`unclaimed_recipient_enc`) is erased.
   - Recipient ID is sealed using **AES-256-GCM** with a key derived via **scrypt** from the recovery code.
   - Verification hash is stored separately with its own salt (`auth_salt` + `recovery_code_hash`).
   - Rotating to a custom recovery code re-seals the ciphertext and invalidates the old code immediately.
4. **Admin Single-Row Reveal** — The admin overview endpoint never returns pairing mappings. To inspect a pairing for support purposes, the admin must explicitly confirm a single-row lookup (`POST /api/admin/participants/[id]/reveal`), which decrypts only that participant's entry using the server-side `APP_ENCRYPTION_KEY`.
5. **Mid-Event Cycle Repair** — Supports latecomer insertion (`addLatecomerParticipant`), targeted pair splicing (`spliceParticipantBetweenPair`), withdrawal splicing (`withdrawParticipantAndSplice`), gender-targeted pre-redirect (`redirectUndrawnRecipientByGender`), and undrawn-only uniform reshuffling (`reshuffleUndrawnAssignments`) while verifying bijection and preserving every already-drawn participant's code and recipient.

## Character & i18n System

- **Modular Animated SVGs (`src/components/characters/`)** — Skin tones, hairstyles, colors, eye/mouth expressions, outfits, headwear, footwear, pants colors, accessories, companion pets, backdrop tints/patterns, and CSS idle/entrance animations are driven by a Zod-validated `CharacterConfig` JSON object.
- **Internationalization (`src/lib/i18n.tsx`)** — Defaults to English (`en`) with a persistent `EN | VI` toggle stored in `localStorage`. Vietnamese search (`src/lib/vietnamese.ts`) normalizes diacritics including `đ/Đ` for partial and accent-insensitive matching.
