# Games — a collection of web games for game night

A monorepo of self-made browser games built to play with friends ("game night" / *chơi vui là chính*). Each game is an
independent project in its own folder with its own `package.json` and lockfile. The three Next.js games share one
philosophy: **static / Cloudflare-friendly, realtime via Supabase, no dedicated backend required**. All game rules and
sync run client-side; persistence is `localStorage` or share-link state.

> Developers and AI agents: start with [`AGENTS.md`](./AGENTS.md) for canonical context (architecture, realtime
> protocols, commands, limitations), then the owning game's `README.md`.

## Games

| Folder | Game | Summary | Live |
| --- | --- | --- | --- |
| [`chess/`](./chess) | **Bàn Cờ** — Caro & Chess | Two-player Caro (Gomoku 15×15 / 19×19, Freestyle & Blocked-2-Ends) and standard international chess: online by invite link, local pass-and-play, live spectators, emoji reactions, per-turn clock, undo/draw/rematch and mid-game board switch. | https://ban-co.pages.dev |
| [`cow-race/`](./cow-race) | **Đua Bò ỤM BÒ** | A playful 2D canvas cow-racing wheel with an online Watch Party room and results saved in `localStorage`. | https://cow-race.pages.dev |
| [`hot-potato/`](./hot-potato) | **BOM NỔ TRÊN TAY** — Hot Potato Party | A party bomb-passing game with 35 fast challenges and 25 funny penalty cards; pass-and-play or online via Supabase Realtime. | https://hot-potato-qpq.pages.dev |
| [`bomberman/`](./bomberman) | **Pragmatic Bomberman** | Server-authoritative realtime Bomberman (2–4 players or solo vs bots). Different architecture and a separate repository nested in this folder. | https://pragmatic-bomberman.dev-h1620.workers.dev · https://pragmatic-bomberman-sg.onrender.com |

> ⚠️ **`bomberman/` is its own git repository** ([`pragmatic-vibe/bomberman`](https://github.com/pragmatic-vibe/bomberman))
> nested inside this folder and git-ignored by the root repo (`/bomberman/`). It is documented here because it is present
> in the checkout, but it is not part of this repo's history and must not be committed from here.

UI text is mostly Vietnamese (game names, in-game strings). Documentation in this repo is written in English.

## Shared tech stack (chess / cow-race / hot-potato)

- **Next.js 16 (App Router) + React 19 + strict TypeScript + Tailwind CSS v4**
- shadcn/ui-style components (`components/ui/`, Radix), `lucide-react`, `sonner`; per-game extras: `chess.js` (chess),
  `canvas-confetti` (cow-race), `framer-motion` (hot-potato)
- **Supabase Realtime** (Broadcast + Presence) for online rooms; `BroadcastChannel` + `localStorage` fallback between tabs
  when it is not configured (cow-race instead falls back to single-screen mode)
- **Web Audio API** for synthesized sound; cow-race also ships one recorded cow-moo MP3
- **Cloudflare Pages** for the static export; no database or custom server

`bomberman/` uses a different stack: Vite + React 18 + Tailwind v3 client, a shared protocol package, an authoritative
20 Hz Node engine (Express + `ws`), deployed either to Cloudflare Workers + a Durable Object or to Render.

## Structure

```
games/                     # root repo (no root package.json)
├── chess/                 # Bàn Cờ        → Cloudflare Pages project `ban-co`
├── cow-race/              # Đua Bò ỤM BÒ  → Cloudflare Pages project `cow-race`
├── hot-potato/            # Hot Potato    → Cloudflare Pages project `hot-potato`
├── bomberman/             # separate git repo, git-ignored (Workers + DO / Render)
├── AGENTS.md              # LLM/agent context
└── README.md
```

Each game folder has its own `README.md`, `package.json` and `pnpm-lock.yaml` — `cd` into the game you want to run. There
is no root workspace.

## Run locally

Requirements: Node.js 20+ and pnpm.

```bash
cd chess        # or cow-race / hot-potato
pnpm install
pnpm dev        # http://localhost:3000
pnpm typecheck  # tsc --noEmit
pnpm test       # Vitest
pnpm build      # production build (Next.js server mode)
```

For `bomberman/`: `pnpm install && pnpm dev` (Node server on `:3001` + Vite on `:5173`, open http://localhost:5173). See
[`bomberman/README.md`](./bomberman/README.md) for the production and Cloudflare commands.

Each Next.js game ships an `.env.example`; copy it to `.env.local` and fill in your Supabase URL + anon key if you want
online rooms synced across devices. Without env vars the games still run and sync between tabs in the same browser.

## Testing & deployment (quick reference)

| Game | Tests | Deploy |
| --- | --- | --- |
| chess | `pnpm typecheck && pnpm test` — **55** | `pnpm pages:build` → `pnpm deploy` (Pages `ban-co`) |
| cow-race | `pnpm test` — **38** | `pnpm pages:build` → `pnpm deploy` (Pages `cow-race`) |
| hot-potato | `pnpm test` — **23** | `pnpm pages:build` → `pnpm deploy` (Pages `hot-potato`) |
| bomberman | `pnpm test` — **25** | `pnpm cf:deploy` (Workers + DO) or Render via `render.yaml` |

Details, protocols and architecture live in each game's own `README.md`.

## Docs index

- [`AGENTS.md`](./AGENTS.md) — canonical technical context for developers and AI assistants.
- Per-game `README.md` — the authoritative deep dive for that game.

## Security notes

`.env.local`, `.dev.vars`, `.env*` (except `.env.example`), `.next/`, `out/`, `dist/`, `node_modules/` and `.wrangler/`
are all in `.gitignore` and are never committed. This repository is **private**; never commit secret keys (service-role
keys, tokens, …) to source control. The `NEXT_PUBLIC_SUPABASE_*` values are public/anon by design.
