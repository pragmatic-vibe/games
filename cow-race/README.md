# 🐄 Đua Bò ỤM BÒ

A playful 2D cow-racing wheel for a game night — **Next.js + TypeScript + Tailwind CSS + shadcn/ui + HTML5 Canvas**,
with an online **Watch Party room** over **Supabase Realtime Broadcast + Presence**. No dedicated backend, no database, no
custom WebSocket server: everything runs in the browser, saves itself in `localStorage`, can be shared as a link, and the
whole room watches exactly one race. The UI is Vietnamese.

- Live: https://cow-race.pages.dev
- Deployed to Cloudflare Pages project **`cow-race`**.

## Run the project

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build      # production build (Next.js)
pnpm start      # run the production build (Node)
pnpm test       # 38 unit tests (engine, share link, results, room)
pnpm typecheck
pnpm pages:build # static export to out/ for Cloudflare Pages
pnpm pages:dev   # static build + try it with wrangler pages dev
pnpm deploy      # static build + deploy to Cloudflare Pages
```

## Features

### Single-screen mode (home page)
- **Race setup**: enter 2–80 cows (one name per line), quick templates (*Ai trả tiền cà phê? / Trưa nay ăn gì? / Chốt
  lịch cuối tuần*), duration 10 s / 20 s / 35 s, mode **Pick one winner** or **Full ranking**, a remove-champion toggle,
  shuffle, and "create share link".
- **2D canvas cow-race engine**: 8 cow palettes + random accessories, grass, wildflowers, mud puddles, fences, parallax
  clouds, `XUẤT PHÁT` / `VỀ ĐÍCH` boards, smooth camera, mini progress bar, **slow-motion + cinematic zoom** when the top
  2–3 cows are within the final 100 px.
- **Chaos on the track**: `ỤM BÒ! TĂNG TỐC!`, `Đang gặm cỏ...`, `Trượt bùn!`, `Húc đít!` plus **rubber-banding** that
  keeps the herd close until the final 20 % of the track.
- **Results & celebration**: champion modal with confetti, cup, winner preview, Top-3 podium (and the full table in
  ranking mode), **Race again**, **Remove champion & race on**, **Copy results** for Zalo/Messenger.
- **Web Audio sound + a recorded cow moo**: countdown beeps, fanfare + applause on a win, bell clinks on a boost, and a
  **real cow moo** (`public/sounds/cow/dragon-studio-cow-moo-1-472361.mp3`, decoded into a Web Audio buffer and played
  through the master gain) — only when **ỤM BÒ!** starts the race and on each **ỤM BÒ! TĂNG TỐC!**; there is a mute
  button.

### Watch Party room — `/room/<roomId>`
- **Create a room & invite**: press **Tạo phòng đua mới** on the home page → a random room id like `cow-4f9kxq2mnp7z`
  is generated, the secret `hostId` is saved in `localStorage` per room, and the host is taken to `/room/<id>`. The room
  has a prominent **Copy invite link** button, an **👀 N watching** badge (Presence, including the host) and a
  **Connected / Reconnecting…** status dot.
- **Host / viewer roles**:
  - **Host**: can edit the cow list, duration, mode, remove-champion toggle, shuffle, **Reset room** (two clicks to
    avoid mistakes) and press **Start race!**.
  - **Viewer**: read-only. Sees a status banner ("Waiting for host to start…", "Race in progress!", "Results!"), a
    read-only cow list and the sync status. Cannot edit or start; the replay/remove buttons in the results modal are
    locked with an "Only the host can…" hint. A viewer may close the modal and press **View results again**.
- **Deterministic race sync**:
  - The engine uses **Mulberry32** PRNG seeded by `seed` with fixed 1/60 s steps → the same seed, cows, duration and mode
    always produce the same events, ranking and champion on every device.
  - When the host presses **Start race!**, it generates a numeric `seed` and `startAt = now + 3000ms` and broadcasts
    **`RACE_START`** with `{ raceId, roomId, hostId, seed, cows, durationSec, mode, removeWinner, startAt, sentAt }`.
  - Every client (host + viewer) syncs the 3-2-1-ỤM BÒ countdown to `startAt` (converted using `startAt - sentAt` so
    clock skew between devices does not shift the countdown), then simulates the same race on its own canvas from the
    shared seed.
  - **`HOST_SYNC`** carries the full room state (`rev`, `hostNow`, `phase`, `cows`, `durationSec`, `mode`, `removeWinner`,
    `race`, `results`): the host sends it after editing cows / changing config / starting / finishing / resetting, and
    **immediately when a new viewer joins via Presence** (or when a viewer sends `REQUEST_SYNC`). A late joiner
    mid-race fast-forwards the engine to the current moment; a joiner after the results sees the champion modal.
- **Smooth reconnect**: the Supabase channel resubscribes after an error/timeout, status is shown clearly, the host
  re-sends the full state when the connection returns, and viewers send `REQUEST_SYNC` after subscribing.

### Realtime protocol

| Event | Sent by | Main payload |
| --- | --- | --- |
| `HOST_SYNC` | Host | `{ roomId, hostId, rev, hostNow, phase, cows, durationSec, mode, removeWinner, race, results }` |
| `RACE_START` | Host | `{ raceId, roomId, hostId, seed, cows, durationSec, mode, removeWinner, startAt, sentAt }` |
| `REQUEST_SYNC` | Viewer | `{ from }` |
| Presence `sync` | Supabase | Each client `track({ clientId, role, joinedAt })` |

The channel name is `cow-race-room:<roomId>`. Payloads are runtime-guarded (`isLikelyRacePayload`, `isLikelyHostSync`).

> This is a friendly room with no authenticating backend. Host rights are enforced by the UI plus a secret `hostId` in
> the host's `localStorage` and a public `hostId` in sync payloads; a technical person could tamper in the browser if they
> tried. Suitable for casual play with friends.

## Sharing a single-screen race

The **Create share link** button (and the room's **Copy invite link**) encode data in the query string:

```
/?e=<base64url names>&seed=<number>&duration=<10|20|35>&mode=<winner|ranking>
/room/<roomId>
```

A room's seed is generated fresh each race and sent in `RACE_START`; everyone in the room gets the same seed + `startAt`.

## Main structure

```
app/
  page.tsx               # Home (single screen + create-room CTA)
  room/page.tsx          # Static shell for every /room/<id> URL (reads id from pathname)
  layout.tsx, globals.css, icon.svg
components/
  cow-race-app.tsx       # Local single-screen app + create-room button + env helper
  app-header.tsx         # Shared brand header
  race-canvas.tsx        # Canvas 2D, camera, parallax, cows, bubbles, HUD, slow-mo, sync countdown & catch-up
  setup-panel.tsx        # Race setup (host/local)
  winner-dialog.tsx      # Champion modal, confetti, podium, copy results
  room-experience.tsx    # Watch party: host/viewer, HOST_SYNC, RACE_START, Presence
  room-fallback.tsx      # Single-screen fallback when Supabase is not configured
  room-shell.tsx         # Reads the room id from the real URL, chooses RoomExperience / RoomFallback
  share-dialog.tsx, cow-avatar.tsx, hint.tsx, ui/...
lib/
  race-engine.ts         # Pure deterministic TS simulation (Mulberry32)
  sound.ts               # Web Audio SFX + the recorded cow moo
  supabase.ts            # Read env & lazy browser client (Broadcast + Presence)
  room-types.ts          # Payload types, event names, startAt helpers
  room-utils.ts          # roomId/hostId, Presence, payload guards
  use-room-channel.ts    # Supabase channel hook: presence, reconnect, broadcast
  results.ts, share.ts, storage.ts, entries.ts, types.ts, utils.ts
  *.test.ts              # 38 Vitest unit tests
.env.example             # Supabase Realtime config template
wrangler.jsonc           # Cloudflare Pages config (pages_build_output_dir: ./out)
public/_redirects        # Cloudflare Pages: /room/* -> /room/ 200
public/_headers          # Immutable cache for /_next/static/*
public/sounds/cow/       # Recorded cow moo (mp3) + README
```

## Tests

`pnpm test` runs 38 tests across 3 files:

| File | Count |
| --- | --- |
| `lib/race-engine.test.ts` | 20 |
| `lib/results.test.ts` | 8 |
| `lib/room-utils.test.ts` | 10 |

## Enable Watch Party rooms (Supabase Realtime)

Single-screen mode works with no setup. To enable **Create a new race room** and the `/room/<roomId>` route:

1. Create a free project at [supabase.com](https://supabase.com).
2. Copy the **Project URL** and **anon/public key** from **Project Settings → API**.
3. Create `.env.local` (see [`.env.example`](./.env.example)):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

4. Restart `pnpm dev` (or rebuild/redeploy, since `NEXT_PUBLIC_*` are embedded at build time).

No tables, SQL, Auth or RLS are needed: rooms use **Broadcast + Presence** on channel `cow-race-room:<roomId>` with the
public anon key. Both values are safe to expose in the browser bundle.

> Without Supabase, the home page shows a guide notice and the create-room button is disabled; opening `/room/<roomId>`
> falls back to **single-screen mode** with a clear note.

## Deploy to Cloudflare Pages

The whole site is client-side (`/`, `/room`), so it is **statically exported** (`NEXT_OUTPUT=export next build` →
`out/`) and hosted on **Cloudflare Pages**:

- `wrangler.jsonc`: Pages config (`name: cow-race`, `pages_build_output_dir: ./out`).
- `public/_redirects`: rewrite `/room/*` → `/room/ 200` so every `/room/cow-xxxx` link returns the static `/room/` shell
  (the URL keeps the room id).
- `public/_headers`: immutable cache for `/_next/static/*`.
- `components/room-shell.tsx`: reads the room id from the real URL (`window.location.pathname`), checks the env and
  renders `RoomExperience` / `RoomFallback`.
- `next.config.ts`: when not exporting (dev / Node) it rewrites `/room/:roomId` → `/room` so local matches production.
- The bundled cow moo MP3 is copied to `out/sounds/cow/` on export.

Deploy with `pnpm deploy` (or `wrangler pages deploy out --project-name cow-race --branch main`; requires
`pnpm exec wrangler login`). `NEXT_PUBLIC_*` are baked in at build time, so configure Supabase in `.env.local` **before**
`pnpm deploy`.

There is no server runtime/Worker needed for this static export; if SSR/API routes are ever added, move to Workers +
`@opennextjs/cloudflare`.

Chơi vui là chính — no fees, no ads 💚
