<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Bàn Cờ — project context

Next.js 16 static-export app (`@/* → ./src/*`). Read `README.md` here for the full detail; this is the quick map.

- **Routes:** `/` (Lobby) and `/room` only. The room reads its config from the **query string**
  (`?id=&game=caro|chess&rule=&size=&turn=`, `mode=local`), so there is no `/room/<id>` path and no dev rewrite. Static
  export is driven by `NEXT_OUTPUT=export` in `next.config.ts`.
- **Plugin architecture:** `src/core/types.ts` holds the `GameEngine<TState,TMove>` contract; `src/core/game-registry.ts`
  registers `src/games/caro/` and `src/games/chess/`. Add a board game by writing an engine + board and registering it.
- **Room logic is pure:** `src/core/room-logic.ts` (host reducer, timeout, snapshot acceptance) and `src/core/timer.ts`
  are unit-tested; `src/core/use-room.ts` wires them to React and `src/core/room-sync.ts` to the transport.
- **Transport:** Supabase Broadcast + Presence when `NEXT_PUBLIC_SUPABASE_*` is set, else `BroadcastChannel` +
  `localStorage` (same browser). Host = earliest joiner, with automatic migration.
- **Verify:** `pnpm typecheck && pnpm test` (55 tests). Never edit `.next/`, `out/` or `node_modules/`.
