# Hosting a room — Bàn Cờ

## Host a game session
1. Open the lobby and click **Create room**. You become the **host** (the first participant).
2. Copy the invite link and share it with friends.
3. The host runs the authoritative reducer: all intents (move, undo, draw, resign, rematch, switch board) go through the
   host, who broadcasts snapshots with a version number.
4. If the host leaves, the earliest remaining participant automatically takes over as host (**host migration**).

## Without Supabase configured
If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are not set, online rooms still sync between tabs in the
same browser via `BroadcastChannel` + `localStorage`. Room codes are 12 lowercase letters/digits and easy to read in a
message; the join box also accepts a full invite link or an older short code (3–24 characters).

## Deploy to Cloudflare Pages
This game is a static export with only `/` and `/room` routes (read from the query string); no Functions or server runtime
needed.

```bash
cd chess
pnpm install
cp .env.example .env.local   # fill Supabase URL + anon key (optional for local)
pnpm deploy                 # static export + deploy to Cloudflare Pages project `ban-co`
```

- Build once: `pnpm pages:build` → `out/`.
- Test locally: `pnpm pages:dev` (`wrangler pages dev` on `out/`).
- If the project name `ban-co` is taken on `pages.dev`, Cloudflare adds a suffix; update `--project-name` accordingly.

Environment variables (`NEXT_PUBLIC_*`) are baked in at build time, so set them in `.env.local` (or `.env.production`)
before deploying.
