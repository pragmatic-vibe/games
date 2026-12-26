# How to play — Bàn Cờ

## Play online (two or more people)
1. Open the lobby and choose **Caro** or **Cờ Vua** (chess), board size and rules, and the per-turn clock.
2. Click **Create room** — you get an invite link like `/room?id=ABCDE&game=caro&size=15`.
3. Send the link to a friend. They open it and take seat **P2**. Anyone opening after becomes a **spectator** (read-only
   board, can still react).
4. Only the player whose turn it is can move; the clock counts down and running out loses the game immediately.
5. Use **Undo**, **Draw**, **Resign** or **Rematch** — each needs the other player to accept. **Switch board** (Caro ↔
   Chess) is synced for the whole room.

## Play locally on one device
1. Choose **Local** mode (`mode=local`).
2. Both players share the same device and pass it back and forth — whoever's turn it is taps.
3. Undo, draw, resign and rematch apply instantly; no invite link needed.

## Caro rules
- Board **15×15** or **19×19**.
- **Freestyle**: 5 or more stones in a row wins.
- **Blocked-2-Ends** (Vietnamese Caro): exactly 5 in a row with at least one open end; 6+ stones or a fully blocked line
  does not win.
- The last move is marked; the winning line and stones are highlighted.

## Chess rules
- Full rules via `chess.js`: castling, en passant, promotion (Queen / Rook / Bishop / Knight), check, checkmate,
  stalemate, 50-move rule, threefold repetition, insufficient material.
- Legal-move hints appear when you pick a piece; the selected square, king in check and last move are highlighted.
- Board flip, SAN move sheet, captured pieces and material balance.

## Sound
Web Audio synthesized effects (place, capture, check, win, draw). Sound starts after your first interaction; mute with the
header button, saved in `localStorage`.
