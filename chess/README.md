# Bàn Cờ — Caro & Chess for two players

A two-player web app for **Caro (Gomoku)** and **international chess**: play online through an invite link (Supabase
Realtime Broadcast + Presence), play pass-and-play on one device, or watch as a spectator. The architecture is
plugin-first so a new board game can be added without touching the room layer. The UI is Vietnamese.

- Next.js 16 (App Router) + strict TypeScript + Tailwind CSS v4
- [`chess.js`](https://github.com/jhlywa/chess.js) for standard international chess rules
- Sound synthesized with the Web Audio API (no MP3 files)
- Static export, deployed to Cloudflare Pages project **`ban-co`** → https://ban-co.pages.dev

## Features

### Room & realtime
- Create an online room in one click and get an invite link `/room?id=...&game=...`; the second person to open it takes
  seat P2, anyone after that becomes a spectator.
- Moves, state, reactions, board switch, draw/undo requests, resign and rematch are synced over Supabase Realtime.
- **Host-authoritative reducer**: the earliest joiner is host, applies intents and broadcasts a versioned snapshot; if the
  host leaves, the next participant takes over automatically (host migration).
- Turn locking: only the player whose turn it is can move; spectators are read-only but can still send reactions.
- **Per-turn clock**: 0 (unlimited), 15, 30 or 60 seconds; running out loses immediately. The clock does not reset when a
  snapshot arrives that does not change the turn (remaining time is carried over).
- **Floating reactions**: emoji + short text, shown in sync to everyone in the room.
- **No-setup fallback**: without Supabase env vars, online rooms still sync between tabs of the same browser through
  `BroadcastChannel` + `localStorage`; a dropped Supabase connection also falls back.
- Clean, canonical URLs via `history.replaceState`: `?id=<code>&game=caro|chess&rule=...&size=...&turn=...`, plus
  `mode=local` for pass-and-play.
- Responsive, touch-friendly layout; warm-paper + teal palette; Be Vietnam Pro / Lora fonts.

### Caro
- Board **15×15** or **19×19**.
- Two rules: **Freestyle** (5 or more in a row) and **Blocked-2-Ends** (Vietnamese Caro: exactly 5 in a row with at least
  one open end; 6+ or a fully blocked line does not win).
- Last move marked (orange dot), winning line and stones highlighted.
- Board zoom 100 / 125 / 150 / 175 % with a scroll/pan frame and a "fit to screen" reset.

### Chess
- Full rules via `chess.js`: castling, en passant, promotion (dialog to pick Queen / Rook / Bishop / Knight), check,
  checkmate and draws (stalemate, 50-move, threefold repetition, insufficient material).
- Legal-move hints when a piece is selected, selected square, king in check and last move highlighted.
- Board flip, SAN move sheet, captured pieces and material balance.

### Shared controls
- **Undo** request (accept/decline), **draw** offer (accept/decline), **resign**, **rematch** (offer/accept/decline).
- **Switch board mid-game** (Caro ↔ Chess) with a confirmation dialog, synced to the room.
- **Local mode**: undo, draw, resign and rematch apply immediately.
- Sound on/off (saved in `localStorage`) and toast notifications for room state.

## Quick start

```bash
pnpm install
cp .env.example .env.local   # fill Supabase URL + anon key (optional for local play)
pnpm dev                    # http://localhost:3000
```

Environment variables (see `.env.example`):

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |

No tables, SQL, Auth or RLS are needed — only Supabase Realtime Broadcast + Presence. Without env vars you can still play online between tabs of the same browser (fallback).

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` / `pnpm start` | Build and run the normal Next.js server |
| `pnpm typecheck` | Strict TypeScript check |
| `pnpm test` | 55 Vitest unit tests |
| `pnpm pages:build` | Static export to `out/` (`NEXT_OUTPUT=export`) |
| `pnpm pages:dev` | Static export then try it with `wrangler pages dev` |
| `pnpm deploy` | Static export then deploy to Cloudflare Pages project `ban-co` |

## Architecture

```
src/
├── app/
│   ├── layout.tsx            # Fonts, metadata, Toaster
│   ├── page.tsx              # Home / Lobby
│   ├── room/page.tsx         # Room page (client, config from the query string)
│   └── globals.css           # Tailwind v4 theme tokens + board styles
├── core/
│   ├── types.ts              # GameEngine<TState,TMove>, RoomConfig/Snapshot/Intent, URL helpers, guards
│   ├── game-registry.ts      # Registers the Caro & Chess plugins
│   ├── room-logic.ts         # Pure reducer: intent → snapshot, timeout, snapshot acceptance
│   ├── room-sync.ts          # Supabase Broadcast+Presence, BroadcastChannel fallback, room codes
│   ├── use-room.ts           # React hook: room orchestration, clock, sound, reactions
│   ├── timer.ts              # Turn clock (format, urgency, carry remaining)
│   ├── sound.ts              # Web Audio synth (place, capture, check, win, draw…)
│   └── utils.ts              # cn, copy, hash, token
├── games/
│   ├── caro/                 # engine.ts (rules, win detection, serialize) + CaroBoard.tsx
│   └── chess/                # engine.ts (chess.js adapter, status, captures, SAN) + ChessBoard.tsx
├── components/
│   ├── Lobby.tsx             # Pick board, rules, clock, create/join room
│   ├── RoomArena.tsx         # Room frame: URL, status, board, sidebar, reactions
│   ├── RoomHeader.tsx        # Header, players, spectators, copy invite link
│   ├── GameControls.tsx      # Undo / draw / resign / rematch / switch board
│   ├── QuickReactions.tsx    # Floating reactions
│   ├── SoundToggle.tsx
│   └── ui/                   # shadcn/ui-style: button, card, dialog, input, badge…
```

### Plugin contract

Each game provides a pure `GameEngine<TState, TMove>` (no React):

```ts
interface GameEngine<TState, TMove> {
  createInitialState(config: RoomConfig): TState;
  getTurn(state: TState): PlayerSlot;
  getLegalMoves(state: TState, player: PlayerSlot): TMove[];
  applyMove(state: TState, move: TMove, player: PlayerSlot): TState;
  getStatus(state: TState): GameStatus;
  undo(state: TState): TState | null;
  rematch(state: TState, config: RoomConfig): TState;
  historyLength(state: TState): number;
  serialize(state: TState): unknown;
  deserialize(raw: unknown, config: RoomConfig): TState | null;
}
```

Game state is serialized to JSON inside a `RoomSnapshot`, so rooms, sync, undo, draw, timeout and board switching work
the same for every game. Adding a game = write the engine + board component + metadata and register it in
`game-registry.ts` (plus the game choice in the Lobby).

### Room sync

- **Authority**: the participant with the earliest `joinedAt` (ties by `clientId`) is host — `pickHostId`. Non-host
  clients send `hello` / `request_state` periodically to get a snapshot; the host broadcasts a snapshot after every
  intent.
- **Intents** (client → host): `move`, `undo_request` / `respond_undo`, `draw_offer` / `respond_draw`, `rematch_offer` /
  `respond_rematch`, `resign`, `switch_game`. Other messages: `state` (host snapshot), `reaction`, `hello`,
  `request_state`.
- **Host reducer** `applyRoomIntent(...)` is pure and fully unit-tested; the host also stores the latest snapshot in
  `localStorage` so a reload recovers the room.
- **Snapshot acceptance**: a client only accepts snapshots from the current authority with a version greater than or
  equal to its own (equal versions let a guest that provisionally self-elected yield to the real host).
- **Clock**: the host (or local mode) applies timeouts; a snapshot that changes the turn resets the clock, one that does
  not carries the remaining time (`carryTurnClock`).

## Testing

```bash
pnpm typecheck && pnpm test
```

55 tests across 5 files:

| File | Count | Coverage |
| --- | --- | --- |
| `src/games/caro/engine.test.ts` | 14 | Placement, turn alternation, five-in-a-row, overline, blocked ends, 19×19, undo, serialize |
| `src/games/chess/engine.test.ts` | 15 | Legal moves, castling, en passant, promotion, check/checkmate, draw cases, captures, undo, serialize |
| `src/core/room-logic.test.ts` | 14 | Intent application, turn locking, undo, draw, resign, rematch, switch game, timeout, snapshot acceptance, local helpers |
| `src/core/timer.test.ts` | 6 | Clock formatting, urgency thresholds, clock carry |
| `src/core/room-sync.test.ts` | 6 | Room-code normalize/validate, extract from link, host pick, participant sorting |

The app has also been checked manually in a browser (local flows, a 3-person online flow, mobile layout).

## Deploy to Cloudflare Pages

Already configured for a static Cloudflare Pages site (`wrangler.jsonc`: project `ban-co`, output `./out`;
`public/_headers` caches `_next/static` assets).

```bash
# First time: create the Pages project (if it doesn't exist)
pnpm exec wrangler pages project create ban-co --production-branch main --force

# Build static export + deploy
pnpm deploy
```

Notes:
- The static export is only `/` and `/room` (parameters read from the query string) — no Functions or server runtime.
- `NEXT_PUBLIC_*` are embedded at build time; set them in `.env.local` (or `.env.production`) before `pnpm deploy`.
- Check the static build locally: `pnpm pages:build && pnpm exec wrangler pages dev out`.
- If `ban-co` is taken on `pages.dev`, Cloudflare assigns another suffix; update `--project-name` if you rename the project.

## Design notes

- No dedicated backend: all rules and sync run in the client, which suits a trusted two-player game shared by invite
  link.
- Room codes are 12 lowercase letters/digits (hard to guess, easy to read in a message); the "join room" input accepts
  both a code and a full invite link, including older short codes (3–24 characters).
- Sound only plays after a user action (unlocking the AudioContext), with a quick mute button in the header.
