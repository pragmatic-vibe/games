# 🐄 Cow sound folder

File currently used by the game:

- `dragon-studio-cow-moo-1-472361.mp3` — a real recorded cow moo (1.32 s)

## When it plays

- When **ỤM BÒ!** starts the race (after the GO beep)
- Every time a cow gets an **ỤM BÒ! TĂNG TỐC!** boost / sprint

It does not play at other moments (tail bumps, victory, button presses…).

## Replacing the file

You can replace it with another `.mp3` of the same name, or drop in a new file and update the path in
`lib/sound.ts` (`MOO_SAMPLE_URL`). After changing it, run `pnpm deploy` to update the live build (the file is copied
into `out/sounds/cow/` on static export).
