# Hosting a room — Cow Race

## Enable Watch Party Rooms
The single-screen home page works with no setup. To enable **Create a new race room** and `/room/<roomId>`:
1. Create a free project at https://supabase.com.
2. Copy the **Project URL** and **anon/public key** from **Project Settings → API**.
3. Create `.env.local` (see `.env.example`):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   ```
4. Restart `pnpm dev` or rebuild/redeploy (`NEXT_PUBLIC_*` are baked in at build time).

No tables, SQL, Auth or RLS needed — rooms use Supabase Broadcast + Presence on channel `cow-race-room:<roomId>`.
Without env vars the create-room button is disabled and `/room/<roomId>` falls back to single-screen mode with a clear
note.

## Deploy to Cloudflare Pages
Static export (`NEXT_OUTPUT=export`) to `out/`, hosted on Cloudflare Pages:
```bash
pnpm install
pnpm pages:build      # static export to out/
pnpm pages:dev        # try it locally with wrangler pages dev
pnpm deploy           # deploy to Cloudflare Pages project `cow-race`
```
- `wrangler.jsonc` configures Pages (`name: cow-race`, output `./out`).
- `public/_redirects` rewrites `/room/*` → `/room/` so every `/room/cow-xxxx` returns the static shell while keeping the
  room id in the URL.
- `public/_headers` caches `/_next/static/*` immutably.
- The bundled cow moo MP3 is copied into `out/sounds/cow/` on export.

## Security note
This is a fun room with no backend authentication. Host rights are locked by the UI plus a secret `hostId` in
`localStorage` and a public `hostId` in sync payloads; a technical person could tamper if they tried. Fine for friendly
play.
