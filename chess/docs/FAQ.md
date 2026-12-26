# FAQ — Bàn Cờ

**Do I need an account?** No. No sign-up, no payment, no ads.

**Do I need Supabase?** No. Online rooms work without env vars using tab-to-tab fallback; Supabase only syncs across real
devices.

**How many players?** 2 players plus any number of spectators.

**Board sizes?** Caro 15×15 or 19×19; standard 8×8 chess.

**Can I take back a move?** Yes — send **Undo**, the other player accepts or declines.

**What if the host leaves mid-game?** Host migration: the earliest remaining participant becomes host automatically.

**Does the clock reset?** The clock resets when the turn changes; if the turn does not change, the remaining time carries
over.

**Is my data saved?** Room snapshots are kept in `localStorage` on the host's device so the room survives a reload.
Nothing is stored on a server.

**Live URL:** https://ban-co.pages.dev
