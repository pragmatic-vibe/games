# Bàn Cờ — Caro & Chess

A two-player web game for **Caro (Gomoku)** and **international chess**: play online by invite link, play pass-and-play
on one device, or watch as a spectator. Deployed to Cloudflare Pages at https://ban-co.pages.dev.

## What this is
- **Online play**: create a room in one click and get an invite link (`/room?id=...&game=caro|chess&rule=...&size=...`).
  P2 takes the second seat; anyone after that becomes a spectator.
- **Local pass-and-play**: `mode=local`, two people share one device.
- **Spectator mode**: read-only board, can still send reactions.
- **Realtime sync**: Supabase Realtime (Broadcast + Presence) for online rooms; falls back to tab-to-tab sync via
  `BroadcastChannel` + `localStorage` when Supabase env vars are not configured.

## Who it's for
Friends or couples who want a quick no-account game night, and anyone who wants Caro (15×15 / 19×19, Freestyle /
Blocked-2-Ends) or standard chess with valid-move hints, castling, en passant, promotion, stalemate and draw rules.

## Key features
- Host-authoritative reducer with host migration when the host leaves.
- Per-turn clock (off / 15 / 30 / 60 s); running out loses immediately.
- Reactions: emoji + short message shown to everyone in the room.
- Undo / draw offer / resign / rematch, each with accept or decline.
- Switch board mid-game (Caro ↔ Chess) with confirmation, synced across the room.
- Sound on/off saved in `localStorage`; a responsive board that fits one screen on desktop and mobile.

## Tech stack
Next.js 16 (App Router), strict TypeScript, Tailwind CSS v4, `chess.js` for chess rules, Web Audio API for synthesized
sound (no MP3 files), static export to Cloudflare Pages. No dedicated backend.

## Docs in this folder
- [`HOW_TO_PLAY.md`](./HOW_TO_PLAY.md) — step-by-step how to play online and locally.
- [`HOSTING.md`](./HOSTING.md) — how to host a room and deploy to Cloudflare Pages.
- [`FAQ.md`](./FAQ.md) — common questions and limits.

## Related
- Root [`AGENTS.md`](../../AGENTS.md) — canonical LLM context (architecture, protocols, commands).
- Full manual: [`chess/README.md`](../../chess/README.md).
