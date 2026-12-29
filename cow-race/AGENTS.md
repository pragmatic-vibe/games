<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Đua Bò ỤM BÒ — project context

Next.js 16 static-export app. Unlike chess, this app has **no `src/`**: code lives at `app/`, `components/`, `lib/` and
the alias is `@/* → ./*`. Read `README.md` here for the full detail.

- **Routes:** `/` (single screen) and `/room` (static shell). `/room/<id>` is served by the `/room/` shell, which reads
  the id from `window.location`; `next.config.ts` rewrites `/room/:roomId → /room` in dev/Node and `public/_redirects`
  does it in production. Static export is driven by `NEXT_OUTPUT=export`.
- **Deterministic core:** `lib/race-engine.ts` is a pure simulation (Mulberry32 seeded PRNG, fixed 1/60 s step). Same
  seed + cows + duration + mode = same race everywhere. Never introduce `Math.random` or `Date.now` into the simulation.
- **Watch party:** `components/room-experience.tsx` is the host/viewer logic; `lib/use-room-channel.ts` owns the Supabase
  channel (Broadcast + Presence, auto-resubscribe); `lib/room-types.ts` / `lib/room-utils.ts` hold the protocol and runtime
  guards. Host authority = secret `hostId` in `localStorage`; room ids are `cow-` + 12 chars.
- **No Supabase:** the create-room button is disabled and `/room/<id>` renders `RoomFallback` (single-screen mode).
- **Sound** is Web Audio synth plus one real cow-moo MP3 in `public/sounds/cow/`.
- **Verify:** `pnpm typecheck && pnpm test` (35 tests). Never edit `.next/`, `out/` or `node_modules/`.
