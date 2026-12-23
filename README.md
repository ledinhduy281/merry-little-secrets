# Merry Little Secrets

**Interactive Secret Santa web app** with bespoke animated SVG characters, an encrypted recovery vault, ambient holiday piano music, bilingual `EN | VI` support, and an isolated sandbox preview.

**Live demo:** [https://merry-little-secrets.vercel.app](https://merry-little-secrets.vercel.app)

---

## Highlights

- **8-Scene Animated Holiday Journey** — Welcome, searchable identity selection, confirmation, interactive gift-opening reveal, recipient card, gathering invitation (Google Maps + Google/Outlook/`.ics` calendar export), one-time recovery ticket, and community gallery.
- **22+ Modular Animated SVG Characters** — Humaaans-inspired layered SVGs with part-level CSS motion (waving, head-tilt, blinking, bouncing, scarf sway), hairstyles, outfits, eyewear, footwear, accessories, and companion pets.
- **Self-Avatar Studio** — Returning participants can customize their own avatar and export high-resolution **PNG** or **SVG** keepsake cards.
- **Zero-Login Participant Flow & Encrypted Recovery Vault** — Cryptographic derangement (no self-matches, strict bijection), atomic concurrent claims, and **AES-256-GCM + scrypt** sealed recovery tickets with rate-limited cross-device recovery and custom code rotation.
- **Mid-Event Resilience** — Safe cycle-preserving **withdraw**, **splice-in latecomer**, **gender-targeted pre-redirect**, and **undrawn-only reshuffle** operations without altering already-drawn participants.
- **Isolated Sandbox & Admin Dashboard** — `/admin` manages participants, avatars, event details, and lifecycle (`draft` → `open` → `closed` → `archived`). Single-row confirmed reveal keeps assignments hidden by default. `/preview` mirrors the live app in a fully isolated `sandbox` mode.
- **Bilingual `EN | VI` Toggle** — Defaults to English with instant switching to Vietnamese (including diacritic-insensitive search and sorting).
- **Ambient Piano Audio & SFX** — Bundled instrumental playlist (see [`public/audio/CREDITS.txt`](public/audio/CREDITS.txt)) with a Web Audio synthesizer fallback, marquee track display, and persistent mute/volume controls.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router) + React 19 |
| Language | TypeScript 6 |
| Styling & Motion | Tailwind CSS v4 + Framer Motion |
| Database & ORM | SQLite / Turso Cloud (`@libsql/client`) + Drizzle ORM |
| Validation | Zod v4 |
| Testing | Vitest 5 |
| Hosting | Vercel + Turso Cloud (free-tier compatible) |

---

## Project Structure

```text
merry-little-secrets/
├── docs/
│   ├── ARCHITECTURE.md         # System design, crypto vault & cycle algorithms
│   └── DEPLOYMENT.md           # Step-by-step Turso + Vercel deployment guide
├── public/
│   └── audio/                  # Royalty-free holiday piano tracks & CREDITS.txt
├── src/
│   ├── app/                    # Next.js App Router pages, OG/icon & API routes
│   │   ├── admin/              # Admin dashboard route (/admin)
│   │   ├── preview/            # Isolated sandbox preview (/preview)
│   │   └── api/                # Admin, draw, recovery, bootstrap & .ics APIs
│   ├── components/
│   │   ├── admin/              # AdminDashboard & CharacterCustomizerModal
│   │   ├── ambient/            # AmbientChristmasScene & AudioPlayer
│   │   ├── characters/         # Modular animated SVG renderer, options & presets
│   │   ├── experience/         # Top-level scene orchestrator
│   │   └── scenes/             # Scenes 01–08, Draft, Recovery & Avatar Studio
│   ├── db/                     # Drizzle schema, client, auto-init & demo seed data
│   ├── lib/                    # i18n, audio engine, calendar/ICS, SVG/PNG export
│   ├── server/                 # Auth, crypto, derangement, audit & assignments vault
│   └── types/                  # Shared ambient declarations
├── tests/                      # Unit, security, concurrency & calendar test suites
├── .env.example                # Environment variable template
├── LICENSE                     # MIT License
└── package.json
```

---

## Quick Start

### 1. Install dependencies & configure environment

```bash
npm install
cp .env.example .env.local
```

Generate two independent 64-character hex secrets for `.env.local`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` (or a pre-hashed `ADMIN_PASSWORD_HASH`) in `.env.local`. By default, `DATABASE_URL=file:./data/merry.db` creates a local SQLite database automatically on first request with 22 generic demo participants in **Draft** mode.

### 2. Run locally

```bash
npm run dev
```

- Participant app: `http://localhost:3000`
- Admin dashboard: `http://localhost:3000/admin`
- Isolated sandbox preview: `http://localhost:3000/preview`

### 3. Verify

```bash
npm run typecheck
npm test
npm run build
```

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | `file:./data/merry.db` locally, or Turso `libsql://...` URL in production |
| `DATABASE_AUTH_TOKEN` | Prod | Turso database auth token |
| `APP_ENCRYPTION_KEY` | Yes | 64-hex-char (32-byte) key for encrypting assignment vault entries |
| `COOKIE_SIGNING_SECRET` | Yes | 64-hex-char (32-byte) secret for signing HTTP-only session cookies |
| `ADMIN_USERNAME` | Yes | Admin dashboard username |
| `ADMIN_PASSWORD` | Yes* | Admin password (alternative to `ADMIN_PASSWORD_HASH`) |
| `ADMIN_PASSWORD_HASH` | Optional* | Pre-hashed scrypt password in `salt:hash` format |

---

## Documentation

- [Deployment Guide (Turso + Vercel)](docs/DEPLOYMENT.md)
- [Architecture & Security Vault](docs/ARCHITECTURE.md)
- [Audio Attribution](public/audio/CREDITS.txt)

---

## License

Released under the [MIT License](LICENSE).
