# 💣 Hot Potato Party

A fast party bomb-passing game: a bomb with a secret fuse (10–50 s) is passed around a circle. Whoever holds it must
complete a 2–5 second challenge to pass it on. When the fuse burns out — **BOOM!** — the holder loses a heart (or is out
if none remain) and draws a funny penalty card. Last person standing wins. Deployed to Cloudflare Pages at
https://hot-potato-qpq.pages.dev.

## What this is
- **Local pass-and-play** (`/local`): 2–12 people share one device, no backend, no account, no network needed.
- **Online room** (`/room/[id]`): the host creates a room (`bom-<id>`), friends join by nickname + avatar, the host starts
  the game; only the player holding the bomb can press the challenge card.
- **35 challenges** in 6 categories with a ShuffleBag so none repeat in a cycle.
- **25 penalty cards** (safe, funny, no repeats while options remain).

## Who it's for
Parties and friend groups who want a quick, loud, silly game that works on one phone passed around, or online with
friends in separate rooms.

## Key features
- 2–12 players, 3 hearts each; a fuse explosion loses 1 heart, 0 hearts = out.
- Secret fuse: Fast 10–20 s / Normal 15–35 s / Tense 20–50 s (time not shown precisely — listen to the accelerating
  tick-tock).
- Challenge modes: All (35) / Easy (21) / Chaotic (14).
- Web Audio synthesized sound (tick-tock, pass, wrong, BOOM, win fanfare); no audio files; mute saved in `localStorage`.
- Supabase Realtime (Broadcast + Presence) for online rooms; falls back to tab sync when env vars are not set.
- The host saves a room snapshot to `localStorage`; reload keeps the room and the remaining fuse time.

## Tech stack
Next.js 16 (App Router), strict TypeScript, Tailwind CSS v4, shadcn/ui-style components, lucide-react, framer-motion,
Supabase Realtime + BroadcastChannel fallback, Web Audio API, static export to Cloudflare Pages.

## Docs in this folder
- [`HOW_TO_PLAY.md`](./HOW_TO_PLAY.md) — local and online play, rules.
- [`HOSTING.md`](./HOSTING.md) — enable online rooms and deploy to Cloudflare Pages.
- [`FAQ.md`](./FAQ.md) — common questions and limits.

## Related
- Root [`AGENTS.md`](../../AGENTS.md) — canonical LLM context.
- Full manual: [`hot-potato/README.md`](../../hot-potato/README.md).
