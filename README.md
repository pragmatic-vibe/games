# Games — a collection of web games for game night

A monorepo of self-made web games. Each game is an independent Next.js project in its own folder, sharing the same philosophy: **static / Cloudflare-friendly, realtime via Supabase, no dedicated backend required**.

## Games

| Folder | Game | Summary | Live |
| --- | --- | --- | --- |
| [`chess/`](./chess) | **Bàn Cờ** — Caro & Chess | 2-player Caro (15×15 / 19×19, Freestyle & Blocked-2-Ends) and standard international chess: online via invite link, local pass-and-play, live spectators, reactions, and a per-turn clock. | https://ban-co.pages.dev |
| [`cow-race/`](./cow-race) | **Đua Bò ỤM BÒ** | A playful 2D canvas cow-racing wheel with online Watch Party rooms and results saved in `localStorage`. | https://cow-race.pages.dev |
| [`hot-potato/`](./hot-potato) | **BOM NỔ TRÊN TAY** — Hot Potato Party | A party bomb-passing game with 35 lightning-fast challenges and funny penalty cards; multiplayer via Supabase Realtime. | https://hot-potato-qpq.pages.dev |

> **Bomberman** lives in its own repository: [`pragmatic-vibe/bomberman`](https://github.com/pragmatic-vibe/bomberman).

## Shared tech stack

- **Next.js (App Router) + strict TypeScript + Tailwind CSS v4** (shadcn/ui-style components, lucide-react)
- **Supabase Realtime** (Broadcast + Presence) for online rooms, with a `BroadcastChannel` fallback between tabs when not configured or disconnected
- **Web Audio API** for synthesized sound effects (no mp3 assets)
- **Cloudflare Pages** for static exports; no database or custom server needed

## Structure

```
games/
├── chess/        # Bàn Cờ — Caro & Chess (Cloudflare Pages: ban-co)
├── cow-race/     # Đua Bò ỤM BÒ (Cloudflare Pages: cow-race)
├── hot-potato/   # Hot Potato Party (Cloudflare Pages: hot-potato)
└── README.md
```

Each folder has its own `README.md`, `package.json`, and `pnpm-lock.yaml` — `cd` into the game you want to run.

## Run locally

Requirements: Node.js 20+ and pnpm.

```bash
cd chess        # or cow-race / hot-potato
pnpm install
pnpm dev        # defaults to http://localhost:3000
pnpm test       # unit tests (where available)
pnpm build      # production build
```

Each game ships with an `.env.example`; copy it to `.env.local` and fill in your Supabase URL + anon key if you want online rooms synced across devices. Without env vars, the games still run locally and fall back to syncing between tabs in the same browser.

## Testing & deployment

See each game's README for details. Quick reference:

- **chess**: `pnpm typecheck && pnpm test` (55 tests), `pnpm pages:build`, `pnpm deploy` → Cloudflare Pages project `ban-co`
- **cow-race**: `pnpm test` (38 tests), `pnpm build`, deploy to Cloudflare Pages project `cow-race`
- **hot-potato**: `pnpm build`, deploy to Cloudflare Pages project `hot-potato` (domain `hot-potato-qpq.pages.dev`)

## Security notes

`.env.local`, `.dev.vars`, `.env*` (except `.env.example`), `.next/`, `out/`, `node_modules/`, and `.wrangler/` are all listed in `.gitignore` and never committed. This repository is **private**; never commit secret keys (service-role keys, tokens, etc.) to source control.
