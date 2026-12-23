# Deploying Merry Little Secrets (Turso Cloud + Vercel)

This application runs on **Next.js (App Router)** + **Turso (LibSQL/SQLite Cloud)** + **Vercel** so participants can access it 24/7 with zero server maintenance.

## Step 1: Create a Turso Cloud Database (Free Tier)

1. Install the Turso CLI or create a database directly at [turso.tech](https://turso.tech):
   ```bash
   turso auth signup
   turso db create merry-little-secrets
   turso db show merry-little-secrets --url
   turso db tokens create merry-little-secrets
   ```
2. Save the generated `DATABASE_URL` (`libsql://...`) and `DATABASE_AUTH_TOKEN`.

## Step 2: Deploy to Vercel (Free Tier)

1. Import this GitHub repository into Vercel (or deploy directly with `npx vercel`).
2. In **Vercel Project → Settings → Environment Variables**, configure:
   - `DATABASE_URL` — your Turso `libsql://...` connection URL
   - `DATABASE_AUTH_TOKEN` — the Turso auth token from Step 1
   - `APP_ENCRYPTION_KEY` — random 64-character hex string:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
   - `COOKIE_SIGNING_SECRET` — a second, distinct random 64-character hex string
   - `ADMIN_USERNAME` — e.g. `admin`
   - `ADMIN_PASSWORD` — a strong admin password (or set `ADMIN_PASSWORD_HASH` in `salt:hash` scrypt format)
3. Deploy! On the first request, the database schema is created automatically and seeded with 22 demo participants in **Draft** mode (existing databases are never overwritten).
4. Open `/admin`, customize your event details and participant roster, test the full flow in the isolated **Sandbox (`/preview`)**, and click **Open Event & Generate Pairings** when you are ready for participants to draw.

## Operational Notes

- **Never commit `.env.local` or `data/*.db`.** Both are listed in `.gitignore`.
- **Keep `/admin` URL private.** Participant access is passwordless and completely isolated from admin routes and sessions.
- **Database backups:** Use `turso db shell` or Turso Point-in-Time Restore before making major roster changes on an active event.
