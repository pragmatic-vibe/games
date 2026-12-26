# AGENTS.md — LLM context for `games`

Canonical quick context for future agents. Read this first, then the owning app's `README.md` (the detailed source of
truth for that game) and its `package.json` (source of truth for scripts/dependencies). If this file and a per-game
README conflict, trust the per-game README/`package.json` and flag it.

## Purpose

- Private monorepo of self-made browser games for playing with friends ("game night"). No accounts, payments, ads or
  backend business domain; the READMEs frame it as just-for-fun play (`chơi vui là chính`).
- The three Next.js apps share one philosophy: **static / Cloudflare-friendly, realtime via Supabase, no dedicated
  backend required**. Game rules and sync run client-side; persistence is `localStorage` / share-link state.
- UI language is mostly Vietnamese (game names, in-game strings). Documentation is English. Keep new UI text in the
  language of the app you touch.

## Repo map (no root workspace)

There is **no root `package.json`/lockfile** — each app is independent: `cd` into it, use its own `pnpm-lock.yaml`.

| Folder | App | Live (as documented) | Hosting |
| --- | --- | --- | --- |
| `chess/` | **Bàn Cờ** — Caro & chess, 2 players | https://ban-co.pages.dev | Cloudflare Pages `ban-co` |
| `cow-race/` | **Đua Bò ỤM BÒ** — cow-race wheel/canvas | https://cow-race.pages.dev | Cloudflare Pages `cow-race` |
| `hot-potato/` | **BOM NỔ TRÊN TAY** — Hot Potato Party | https://hot-potato-qpq.pages.dev | Cloudflare Pages `hot-potato` |
| `bomberman/` | **Pragmatic Bomberman** — see warning | https://pragmatic-bomberman.dev-h1620.workers.dev · https://pragmatic-bomberman-sg.onrender.com | Workers + Durable Object, or Render |

> ⚠️ `bomberman/` is a **separate git repo nested inside this folder**, git-ignored by the root repo (`.gitignore`:
> `/bomberman/`). Do not commit it from here, and only edit it when a task explicitly targets it. It is a different
> architecture (server-authoritative) from the three Next.js apps.

## Next.js warning (chess / cow-race / hot-potato)

The three Next.js apps pin **Next.js 16.5.3** — APIs differ from older Next.js. Their `AGENTS.md` files start with
auto-generated Next.js notices: heed them and check `node_modules/next/dist/docs/` in the app before using unfamiliar
Next.js APIs.

## Shared stack & architecture (chess / cow-race / hot-potato)

- Next.js 16 App Router + React 19 + strict TypeScript + Tailwind CSS v4, shadcn/ui-style components (`components/ui/`,
  Radix) + `lucide-react` + `sonner` (`chess.js` in chess, `canvas-confetti` in cow-race, `framer-motion` in hot-potato).
- **Static export:** `next.config.ts` adds `output:'export'` + `trailingSlash` only when `NEXT_OUTPUT=export` (the
  `pages:build` script). Output `out/` → Cloudflare Pages via `wrangler.jsonc` + `public/_redirects` + `public/_headers`.
  No SSR/API routes. **Do not turn the static room shell into a dynamic route** without reworking static export.
- **Room URLs differ per app:**
  - `chess/` uses a query string: `/room?id=<code>&game=caro|chess&rule=&size=&turn=` (plus `mode=local`). There is no
    `/room/<id>` path and no dev rewrite.
  - `cow-race/` and `hot-potato/` use `/room/<id>`: a static `/room/` shell reads the id from `window.location`. Dev/Node
    uses a `rewrites()` rule in `next.config.ts`; production uses `public/_redirects` (`/room/* → /room/ 200`).
- **Realtime:** Supabase Realtime Broadcast + Presence only — no tables, SQL, Auth or RLS. Host-authoritative
  snapshot/intent patterns. When env vars are absent: chess & hot-potato fall back to `BroadcastChannel` +
  `localStorage` between tabs of one browser; cow-race disables room creation and falls back to single-screen mode.
- **Sound:** synthesized with the Web Audio API after a user gesture (mute persisted in `localStorage`). Exception:
  cow-race ships one recorded cow-moo MP3 in `public/sounds/cow/`.
- **Conventions:** pure game logic lives outside React (`src/core/`, `src/lib/`, `lib/`); components render it; Vitest
  tests sit beside the logic; realtime payloads are runtime-guarded. `@/` alias differs: chess/hot-potato
  `@/* → ./src/*`, cow-race `@/* → ./*` (its app code is at repo-root `app/`, `components/`, `lib/`).

## The games

### `chess/` — Bàn Cờ (Caro & Cờ Vua)

- 2-player Caro (Gomoku 15×15/19×19, Freestyle or Vietnamese Blocked-2-Ends) and full international chess via
  `chess.js`. Online by invite link, local pass-and-play, read-only spectators, emoji reactions, per-turn clock
  (0/15/30/60 s), undo/draw offers, resign, rematch, mid-game board switch.
- Entry points: `src/app/page.tsx` (Lobby), `src/app/room/page.tsx` (room, config from the query string).
- Key modules: `src/core/types.ts` defines the `GameEngine<TState,TMove>` plugin contract; `game-registry.ts` registers
  Caro and Chess; `room-logic.ts` is the pure host reducer (intent → versioned snapshot, host migration to the earliest
  joiner); `room-sync.ts` (Supabase/BroadcastChannel transports, 12-char room codes), `use-room.ts`, `timer.ts`.
  Engines/boards: `src/games/caro/`, `src/games/chess/`.
- Deep dive: `chess/README.md` (protocol, plugin contract, 55 tests).

### `cow-race/` — Đua Bò ỤM BÒ

- Playful 2D canvas cow race: 2–80 named cows, 10/20/35 s races, winner-only or full-ranking modes, rubber-banding
  chaos events, confetti results. Results in `localStorage`; a race can be shared as a base64url query link.
- Entry points: `app/page.tsx` (single-screen), `app/room/page.tsx` (static room shell). Key modules:
  `lib/race-engine.ts` — **deterministic** simulation (Mulberry32 PRNG from `seed`, fixed 1/60 s steps) so every client
  replays the identical race; `components/race-canvas.tsx`, `room-experience.tsx` (host/viewer watch party),
  `lib/use-room-channel.ts`, `lib/supabase.ts`, `lib/room-types.ts`.
- Protocol: host broadcasts `RACE_START {seed, startAt, …}` and `HOST_SYNC` snapshots; viewers `REQUEST_SYNC`; late
  joiners fast-forward the engine deterministically. Room ids are `cow-` + 12 chars.
- Deep dive: `cow-race/README.md` (38 tests).

### `hot-potato/` — BOM NỔ TRÊN TAY (Hot Potato Party)

- Party bomb-passing: 2–12 players, 3 hearts, secret 10–50 s fuse. The holder must solve a 2–5 s challenge to pass the
  bomb; on explosion the holder loses a heart (or is eliminated) and draws a penalty card. Last one standing wins.
- Entry points: `src/app/page.tsx` (home), `src/app/local/page.tsx` (pass-and-play), `src/app/room/page.tsx` (static
  shell) → `src/components/OnlineRoom.tsx`.
- Key modules: `src/lib/game.ts` (pure rules/lobby/pass/explode logic), `src/lib/challenges.ts` (35 challenges in 6
  groups + Fisher–Yates `ShuffleBag`), `src/lib/punishments.ts` (25 cards), `src/lib/realtime.ts` (Supabase or
  BroadcastChannel transport; the host is the single source of truth for state and the fuse timer), `storage.ts`,
  `room-id.ts` (`bom-` + 12 chars). UI: `ChallengeCard.tsx` + `challenges/`, `Arena.tsx`.
- Deep dive: `hot-potato/README.md` (23 tests, rules, challenge table).

### `bomberman/` — Pragmatic Bomberman (separate repo)

- Realtime multiplayer Bomberman, 2–4 players or solo vs bots: **server-authoritative 20 Hz engine**, 60 FPS canvas
  interpolation, power-ups, sudden-death spiral, smart BotAI. Stack: Vite + React 18 + Tailwind v3 client (`client/`),
  shared protocol (`shared/`), engine (`server/game/`), Express + `ws` Node server (`server/index.ts`, single port,
  default 3001) — or the same `RoomManager`/`GameEngine` in a Cloudflare Worker + Durable Object (`worker/index.ts`,
  `wrangler.jsonc`). `render.yaml` is an alternative single-service deploy. Rooms are ephemeral/in-memory; no DB. Room
  codes are 6 uppercase letters.
- Deep dive: `bomberman/README.md`; context: `bomberman/AGENTS.md`.

## Commands (run inside the app folder; Node 20+ + pnpm)

Next.js apps (identical scripts):

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm typecheck      # tsc --noEmit
pnpm test           # vitest run (chess 55 · cow-race 38 · hot-potato 23)
pnpm build          # next build (Node/server mode)
pnpm pages:build    # NEXT_OUTPUT=export next build → out/ (static)
pnpm deploy         # pages:build + wrangler pages deploy out (per-app project)
```

`bomberman/` only: `pnpm dev` (server :3001 + Vite :5173 concurrently), `pnpm build` (typecheck → Vite client →
esbuild server), `pnpm start`, `pnpm test` (25 tests), `pnpm cf:dev` / `pnpm cf:deploy` / `pnpm cf:types` (Worker +
Durable Object).

## Config & env vars (names only — never print/commit values)

- Next.js apps: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see each app's `.env.example`; copy to
  `.env.local`). Public/anon by design, but still never commit `.env.local`/`.dev.vars` (git-ignored). `NEXT_PUBLIC_*`
  are baked in at **build** time: set them before `pnpm deploy` and rebuild after changing. Empty = local/tabs fallback.
- `bomberman/`: `PORT` for the Node server (default 3001); see its README for the Render/Cloudflare variables.

## Data & integrations summary

- No database anywhere. State lives in-memory, in share links (chess: room query params; cow-race: base64url race
  params + room id; hot-potato: room id only) and in per-browser `localStorage` (snapshots for reload recovery, host
  flags, results/history, mute prefs).
- Only external service for the Next.js apps is Supabase Realtime (Broadcast + Presence). Bomberman uses WebSockets
  (`/ws`, `/health`) to its own server/Worker.

## Known limitations & trust model

- Friendly-play security only: **no auth, no anti-cheat**. Host authority is client logic plus a host flag/id in
  `localStorage`; a determined user could tamper from devtools. Suitable for trust-based games with friends, not public
  competitive play.
- No matchmaking, accounts, server-side persistence or global leaderboards.
- Adding SSR/API routes to a Next.js app breaks the static-export + Cloudflare Pages setup; the READMEs say that would
  mean moving to Workers + `@opennextjs/cloudflare`. Treat as a future, uncertain direction, not a plan.
- Uncertain/not documented: target audience beyond "friends at game night", monetization (READMEs say none), and whether
  live URLs are currently up — this file records them as documented, not re-verified.

## Editing guidance for agents

1. Work in the single owning app folder; there is no shared package to update.
2. Keep pure logic in the engine/lib files and add/extend Vitest tests there; if test counts change, update the numbers in
   that app's README (root README and this file quote them too).
3. Verify with `pnpm typecheck && pnpm test` in the app before finishing (bomberman: `pnpm typecheck && pnpm test`). Never
   edit generated output (`node_modules/`, `.next/`, `out/`, `dist/`, `client/dist/`).
4. In per-app `AGENTS.md` files, keep the auto-generated Next.js blocks intact; project context goes below them.
5. Documentation inventory: root `README.md`, this file, per-app
   `README.md` + `AGENTS.md`, per-app `.env.example` + `package.json` + `wrangler.jsonc`, root `.gitignore`. There is no
   `CLAUDE.md`.
