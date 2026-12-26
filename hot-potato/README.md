# 💣 BOM NỔ TRÊN TAY — Hot Potato Party

A chaotic party game for your friend group: a bomb with a **secret fuse** (10–50 seconds depending on the preset) is
passed around the circle. Whoever holds it must beat a **2–5 second challenge** to pass it on. When the fuse runs out →
**BOOM!** The holder loses 1 heart (or is out if they have none left) and draws a **funny penalty card**. The last one
standing is the champion 🏆. The UI is Vietnamese.

Stack: **Next.js 16 (App Router) · strict TypeScript · Tailwind CSS v4 · shadcn/ui-style components · lucide-react ·
framer-motion · Supabase Realtime (Broadcast + Presence) + BroadcastChannel fallback · Web Audio API (zero audio assets)**.

- Live: https://hot-potato-qpq.pages.dev
- Deployed to Cloudflare Pages project **`hot-potato`**.

## Run the project

```bash
pnpm install
pnpm dev        # http://localhost:3000 (or: pnpm exec next dev -p 3005)
pnpm build      # production build
pnpm start      # run the production build
pnpm test       # 23 unit tests (challenge generators, shuffle bag, game state, punishments)
pnpm typecheck
pnpm pages:build # static export to out/ for Cloudflare Pages
pnpm pages:dev   # static build + try it with wrangler pages dev
pnpm deploy      # static build + deploy to Cloudflare Pages
```

## Two ways to play

### 1. One device — `/local` (Pass & Play)
- Works immediately, **no backend / account / network**.
- Add 2–12 players, rename them, pick an emoji avatar, adjust the rules and press **Start!**.
- Pass the phone/tablet around the room — whoever holds the device holds the bomb and does the challenge on screen.

### 2. Online room — `/room/[id]` (URL always looks like `/room/bom-<id>`)
- On the home page press **Create Online Room** → a short room id like `bom-84x2kq7mnp3z` is generated (the host flag is
  saved in `localStorage`) → the host sets a name + avatar to open the room and gets an **invite link**.
- Friends open the link, enter a nickname + avatar to join. Someone joining mid-game becomes a **spectator** and joins
  the next game automatically.
- **Only the host** can change rules, press **Start!**, **Continue!** after an explosion, and **New game!**.
- During an online round, **only the bomb holder** can press the `ChallengeCard` (it is `inert` for others, with an
  "Only X can press" notice).
- State sync goes through `src/lib/realtime.ts`:
  - **Supabase Realtime** (Broadcast + Presence) when `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set
    → real multi-device play.
  - **BroadcastChannel + localStorage presence** fallback when env vars are missing → still playable between tabs of the
    same browser / machine.
- The host stores a state snapshot in `localStorage`; reloading keeps the room and the fuse keeps running with the
  remaining time. Late guests receive the latest `state` and fast-forward.

### Supabase Realtime setup (not required for `/local`)

1. Create a free project at [supabase.com](https://supabase.com).
2. Copy the **Project URL** and **anon/public key** from **Project Settings → API**.
3. Create `.env.local` (see `.env.example`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
```

No tables, SQL, Auth or RLS: only **Broadcast + Presence** on channel `hot-potato-room:<roomId>`. `NEXT_PUBLIC_*` are baked
in at build time, so set them before `pnpm build`.

## Rules & parameters

- **2–12 players**, each with **3 hearts ❤️**. A fuse explosion costs 1 heart; 0 hearts = eliminated (💀). One survivor
  left → champion.
- **Secret fuse** (the exact time is never shown — you only feel it through the accelerating tick-tock, the bomb
  shaking/reddening and the screen heating up):
  - `Nhanh` (Fast): 10–20 s
  - `Vừa` (Normal): 15–35 s
  - `Hồi hộp` (Tense): 20–50 s
- **Challenge modes**:
  - `Hỗn hợp tất cả` (All): all 35
  - `Dễ` (Easy): 21 lighter-brain / medium-reflex challenges
  - `Siêu lầy` (Chaotic): 14 harder, sillier, more chaotic challenges
- **Funny penalties**: on/off in the rules section; 25 safe, funny penalty cards (a just-drawn card is not repeated while
  other options remain).
- **No repeats**: `ShuffleBag` (Fisher–Yates) — each type in the active pool appears exactly once before reshuffling, with
  no repeat across two reshuffles. Each pass generates a new challenge for the next player.
- **Passing**: complete the challenge → the bomb moves to the next player (or to a chosen target for the `target_pass`
  challenge); the fuse **does not reset** on a pass.
- **Wrong action**: buzz + screen shake; depending on the challenge it resets progress or lets you retry.
- **Web Audio sound (no files)**: accelerating heartbeat tick-tock, pass swoosh, wrong buzz, big **BOOM** + screen shake +
  confetti, champion fanfare + applause. Mute button (top-right, saved in `localStorage`).

## 35 challenges (6 groups)

21 are Easy, 14 are Chaotic.

| Group | Challenges |
| --- | --- |
| **A · Brain & reflexes** (10) | `math` Speed math · `stroop` Colour trap · `reverse_instruction` Read carefully! · `fake_math` Tricky riddle · `runaway_button` Runaway button · `emoji_count` Count emoji · `odd_emoji` The impostor · `wire_cut` Cut the safe wire · `number_order` Sort fast · `unscramble_word` Unscramble |
| **B · Tap & touch** (5) | `rapid_tap` Rapid bomb taps · `panic_slider` Panic slider · `hold_button` Steady hand · `scratch_reveal` Scratch the ice · `quick_typing` Speed typing |
| **C · Dexterity & timing** (5) | `stop_the_bar` Stop at the right time · `pump_balloon` Pump the balloon · `whack_a_bug` Whack the bug · `vault_dial` Spin the dial · `steady_tilt` Balance the egg |
| **D · Memory & eagle eyes** (5) | `flash_memory` Remember 4 digits · `missing_item` What disappeared? · `quick_maze` Flash maze · `upside_down_read` Read upside down · `shadow_match` Mystery shadow |
| **E · Words & trivia** (5) | `rapid_true_false` True or False? · `pair_match` Match the pair · `no_tone_trap` No-tone trap · `category_imposter` Odd one out · `letter_count` Count letters |
| **F · Social chaos** (5) | `forced_rps` Reverse rock-paper-scissors · `alarm_snooze` Snooze the alarm · `charge_battery` Charge fast · `target_pass` Hit the target · `clean_mud` Wipe the mud |

Word/emoji/trivia challenges draw from per-challenge Vietnamese pools (15–25 items) so repeated games stay fresh. All data
is generated in `src/lib/challenges.ts` and rendered by `src/components/ChallengeCard.tsx` + `src/components/challenges/`
(6 files by group).

## Realtime protocol (host is the source of truth)

| Event | Sent by | Payload |
| --- | --- | --- |
| `state` | Host | `{ state: RoomState }` — the whole room state (increasing `rev`) |
| `intent` | Guest | `{ from, intent }` where `intent.type = 'join' \| 'pass' \| 'request_state'` |
| `request_state` | Guest | `{ from }` — ask for a snapshot on join / reconnect |
| Presence sync | Supabase / localStorage | `{ clientId, role: 'host' \| 'guest', name, joinedAt }` |

- Every payload is checked by a runtime guard (`isRoomState`, `isStateEnvelope`, `isIntentEnvelope`).
- A guest sends `intent pass` with a `challengeId`; the host accepts it only if `from === game.holderId`, it matches the
  displayed `challengeId`, and the target (if any) is still alive.
- The host is the only one who runs the fuse clock and emits `state` on explosion; every client plays sound/effects from
  `phase` & `explosion.id`.
- This is a party game with no authenticating backend; the host flag lives in the host's `localStorage`. Suitable for
  casual play with friends.

## Main structure

```text
src/
  app/
    layout.tsx              # Fonts Be Vietnam Pro + Baloo 2, metadata, SoundProvider, Toaster
    page.tsx                # Home: hero, quick rules, 2 CTAs (local / create online room)
    globals.css             # Dark arcade theme, colour tokens, animation, slider style
    local/page.tsx          # One-device pass & play
    room/page.tsx           # Static shell for every /room/<id> URL (reads id from pathname)
  components/
    SoundProvider.tsx       # Audio-context unlock + mute state
    MuteButton.tsx          # Mute/unmute button
    AppHeader.tsx           # Shared brand header
    BombSprite.tsx          # Animated bomb SVG by intensity (glow, shake, sparks)
    AvatarPicker.tsx        # Emoji avatar dialog (16 choices)
    HomeActions.tsx         # Create Online Room (bom-<id> id, host flag, navigate to /room/<id>)
    RoomShell.tsx           # Reads room id from the real URL then mounts OnlineRoom
    LocalGame.tsx           # Player setup + one-device bomb hand-off + explosion timer
    OnlineRoom.tsx          # Online room: join, lobby, settings sync, host timer, presence, snapshot
    Arena.tsx               # Shared stage: player ring, challenge card, sound, shake, overlays
    ChallengeCard.tsx       # 35-challenge dispatcher + interaction lock for non-holders
    PlayerRing.tsx          # Circular (mobile) / oval (desktop) player ring, hearts, crown, bomb
    ExplosionOverlay.tsx    # BOOM!!! overlay + penalty card + confetti + Continue button
    GameOverOverlay.tsx     # Champion overlay + New game / Back to lobby
    LobbySettings.tsx       # Fuse preset, challenge mode, penalties on/off
    challenges/             # 35 mini-game UIs by group A–F + shared helpers
    ui/                     # Button, Badge, Card, Dialog, Input, Label, Switch, Sonner (shadcn style)
  lib/
    types.ts                # All types: 35 challenge data, Player, RoomState, Intent…
    challenges.ts           # Data pools + 35 generators + Fisher-Yates ShuffleBag + metadata
    punishments.ts          # 25 penalty cards + pickPunishment (avoids repeating the last card)
    game.ts                 # Pure game logic: lobby, join, start, pass, explode, continue, guards
    realtime.ts             # RoomTransport: SupabaseTransport + BroadcastChannel fallback + presence
    sound.ts                # Web Audio synth: ticking, pass, wrong, boom, win, click
    room-id.ts              # Generate / normalize bom-<id> room ids
    storage.ts              # clientId, host flag, room snapshot, muted (localStorage)
    utils.ts                # cn, clamp, normalizeAnswer, copyToClipboard…
    *.test.ts               # 23 Vitest unit tests
public/
  _redirects                # Cloudflare Pages: /room/* -> /room/ 200
  _headers                  # Immutable cache /_next/static/*
wrangler.jsonc              # Cloudflare Pages config (pages_build_output_dir: ./out)
```

> Routing note: `next dev` (and a normal `next build`) use the rewrite `/room/:id` → `/room` in `next.config.ts`; the
> Cloudflare Pages export uses `_redirects` `/room/* → /room/ 200`. So every `/room/bom-<id>` URL is a simple static page,
> no server runtime or Worker needed.

## Tests

- **`src/lib/challenges.test.ts`** (7): all 35 types + metadata + Easy/Chaotic pools; trivia/word/emoji pools 15–25
  items; shuffle bag does not repeat within a cycle and resets correctly; all 35 generators produce valid data across
  seeds; deterministic by RNG.
- **`src/lib/game.test.ts`** (14): create lobby, join/update/max 12, host permissions, settings, start game, valid/invalid
  pass, target_pass, explosion, heart loss, elimination, champion, penalties off, reset lobby, mid-game spectator, realtime
  payload guards, presence & room id.
- **`src/lib/punishments.test.ts`** (2): ≥20 safe cards, unique ids, picks a card different from the previous one.

The app has also been checked manually in a headless browser (local flow, all 35 challenge UIs, online 2-browser flow over
Supabase Realtime) and against the live Cloudflare Pages build.

## Deploy to Cloudflare Pages

The whole site is client-side (`/`, `/local`, `/room`), so it is **statically exported** (`NEXT_OUTPUT=export next build`
→ `out/`) and hosted on **Cloudflare Pages**:

- `wrangler.jsonc`: Pages config (`name: hot-potato`, `pages_build_output_dir: ./out`).
- `public/_redirects`: rewrite `/room/*` → `/room/ 200` so every `/room/bom-<id>` link returns the static `/room/` shell
  (the address bar keeps the room id).
- `public/_headers`: immutable cache for `/_next/static/*`.
- `src/components/RoomShell.tsx`: reads the room id from the real URL and renders `OnlineRoom`.
- `next.config.ts`: when not exporting (dev / Node) rewrites `/room/:id` → `/room` to match production.

Commands: `pnpm pages:build` · `pnpm pages:dev` · `pnpm deploy` (needs `pnpm exec wrangler login`). You can also deploy
directly with `wrangler pages deploy out --project-name hot-potato --branch main`.

`NEXT_PUBLIC_*` are baked in at build time — configure `.env.local` before `pnpm deploy` to enable Supabase Realtime on
the live build. Because the game is pure client-side, a static export on Pages is enough; if server-side/API routes are
ever added, move to Workers + `@opennextjs/cloudflare`.

Chơi vui là chính — fake bomb, virtual explosion, but the laughs are real 💥
