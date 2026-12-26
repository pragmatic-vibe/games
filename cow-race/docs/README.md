# Đua Bò ỤM BÒ — Cow Race

A playful 2D canvas cow-racing wheel for a game-night watch party. Race 2–80 cows on one screen, or create an online
**Watch Party Room** so a whole group sees the same race at the same time. Deployed to Cloudflare Pages at
https://cow-race.pages.dev.

## What this is
- **Single-screen mode** (home page): set up a race, watch it on one device, share a results link.
- **Watch Party Room** (`/room/<roomId>`): the host creates a room, friends join and everyone sees the identical
  deterministic race; the host controls the list, duration and start.
- **Deterministic engine**: the same seed + cow list + duration + mode always produces the same result on every device
  (Mulberry32 PRNG, fixed 1/60 s steps).

## Who it's for
Watch parties, streamers and friend groups who want a silly shared race to decide things ("who pays for coffee?", "what's
for lunch?") with a leaderboard and confetti.

## Key features
- 2–80 cows, quick-set templates (Who pays for coffee? / What's for lunch? / Weekend plan), duration 10 / 20 / 35 s.
- Win-take-all or full ranking mode; optional remove-winner-and-race-again.
- 8 cow palettes + random accessories, parallax clouds, START / FINISH boards, slow-motion + cinematic zoom for the top
  2–3.
- Race events: "ỤM BÒ! SPEED UP!", "Chewing grass…", "Mud slip!", "Tail push!" with rubber-banding that keeps the pack
  close in the last 20 %.
- Real cow moo sound (MP3) plus Web Audio beeps and fanfare; mute button saves your choice in `localStorage`.
- Results: champion modal with confetti and cup, Top-3 podium, full ranking, copy results to Zalo/Messenger.

## Tech stack
Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui-style components, HTML5 Canvas, Supabase Realtime (Broadcast +
Presence) for rooms, static export to Cloudflare Pages. No backend, no database, no custom WebSocket server.

## Docs in this folder
- [`HOW_TO_PLAY.md`](./HOW_TO_PLAY.md) — run a race solo or host a watch-party room.
- [`HOSTING.md`](./HOSTING.md) — enable Supabase rooms and deploy to Cloudflare Pages.
- [`FAQ.md`](./FAQ.md) — common questions and limits.

## Related
- Root [`AGENTS.md`](../../AGENTS.md) — canonical LLM context.
- Full manual: [`cow-race/README.md`](../../cow-race/README.md).
