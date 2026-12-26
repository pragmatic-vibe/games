# Hosting a room — Hot Potato

## Enable online rooms
Local mode (`/local`) needs no setup. To enable **Create Online Room** and `/room/[id]`:
1. Create a free project at https://supabase.com.
2. Copy the **Project URL** and **anon/public key** from **Project Settings → API**.
3. Create `.env.local` (see `.env.example`):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   ```
4. Configure before `pnpm build` (`NEXT_PUBLIC_*` are baked in at build time).

No tables, SQL, Auth or RLS — rooms use Supabase Broadcast + Presence on channel `hot-potato-room:<roomId>`. Without
env vars, local mode still works and `/room` falls back to tab sync.

## Deploy to Cloudflare Pages
Static export to `out/`:
```bash
pnpm install
pnpm pages:build      # static export to out/
pnpm pages:dev        # try locally with wrangler pages dev
pnpm deploy           # deploy to Cloudflare Pages project `hot-potato`
```
- `wrangler.jsonc` configures Pages (`name: hot-potato`, output `./out`).
- `public/_redirects` rewrites `/room/*` → `/room/` so every `/room/bom-<id>` returns the static shell while keeping the
  room id in the URL.
- `public/_headers` caches `/_next/static/*` immutably.
- Or deploy directly: `wrangler pages deploy out --project-name hot-potato --branch main` (requires `wrangler login`).

## Security note
Host rights are stored as a flag in the host's `localStorage`; this is a friendly party game without backend
authentication. Suitable for casual fun, not competitive play.
