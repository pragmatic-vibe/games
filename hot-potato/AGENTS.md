<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## BOM NỔ TRÊN TAY — project context

Next.js 16 static-export app (`@/* → ./src/*`). Read `README.md` here for the full detail.

- **Routes:** `/` (home), `/local` (pass-and-play), `/room` (static shell). `/room/<id>` is served by the shell, which
  reads the id from `window.location`; dev uses the `next.config.ts` rewrite, production uses `public/_redirects`.
- **Host is the source of truth:** `src/lib/game.ts` holds pure rules (lobby, join, pass, explode, continue, winner) and
  the payload guards; `src/lib/realtime.ts` is the transport (Supabase Broadcast + Presence, or BroadcastChannel +
  localStorage fallback); `src/components/OnlineRoom.tsx` runs the host clock and broadcasts snapshots.
- **Data:** `src/lib/challenges.ts` (35 challenge generators + `ShuffleBag`), `src/lib/punishments.ts` (25 cards). Room
  ids are `bom-` + 12 chars (`src/lib/room-id.ts`).
- **Only the bomb holder** may interact with the challenge card; everyone else is locked/inert. Mid-game joiners are
  spectators until the next game.
- **Verify:** `pnpm typecheck && pnpm test` (23 tests). Never edit `.next/`, `out/` or `node_modules/`.
