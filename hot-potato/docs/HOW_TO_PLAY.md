# How to play — Hot Potato

## Local pass-and-play (`/local`)
1. Add 2–12 players, set names and emoji avatars, choose fuse length and challenge mode, then click **Start!**.
2. Pass the phone/tablet around — whoever holds the device holds the bomb and must complete the challenge on screen.
3. Complete the challenge → pass the bomb to the next player (the fuse does **not** reset).
4. When the bomb explodes, the holder loses a heart (or is out at 0 hearts) and draws a penalty card. Last survivor wins.

## Online room (`/room/[id]`)
1. From the home page click **Create Online Room** — generates a room id like `bom-84x2kq7mnp3z` and saves a host flag in
   your browser's `localStorage`.
2. The host sets name + avatar, opens the room, and gets an invite link.
3. Friends open the link, enter nickname + avatar, and join. Late joiners become spectators and join the next round.
4. **Only the host** can change rules, click **Start!**, **Continue!** after an explosion, or **New game!**.
5. During a round, only the player holding the bomb can press the challenge card; others see "Only X can press".
6. Sync: Supabase Realtime if env vars are set, otherwise tab-to-tab fallback.

## Rules at a glance
- 2–12 players, 3 hearts each.
- Fuse: Fast 10–20 s / Normal 15–35 s / Tense 20–50 s (secret; the accelerating tick-tock hints at the explosion).
- 35 challenges across 6 groups; ShuffleBag prevents repeats within a cycle.
- 25 funny, safe penalty cards; a just-used card is not repeated while other options remain.
- Wrong action: buzz + screen shake; may reset progress or let you retry depending on the challenge.

## Sound
All sound is Web Audio synthesized (tick-tock, swoosh, buzz, BOOM, confetti fanfare). Starts after the first interaction;
mute saved in `localStorage`.
