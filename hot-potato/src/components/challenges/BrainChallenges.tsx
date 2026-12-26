'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Scissors, Sparkles } from 'lucide-react';

import { Prompt, ProgressDots, SubHint, choiceButtonClass, visibleChars, type ChallengeViewProps } from './shared';
import { Badge } from '@/components/ui/badge';
import { COLOR_META, TONE_STYLES } from '@/lib/challenges';
import { sfx } from '@/lib/sound';
import type {
  EmojiCountChallenge,
  FakeMathChallenge,
  MathChallenge,
  NumberOrderChallenge,
  OddEmojiChallenge,
  ReverseInstructionChallenge,
  RunawayButtonChallenge,
  StroopChallenge,
  UnscrambleWordChallenge,
  WireCutChallenge,
} from '@/lib/types';
import { cn } from '@/lib/utils';

/* 1. math ------------------------------------------------------------ */

export function MathView({ data, onPass, onWrong }: ChallengeViewProps<MathChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#ff9a3d]/25 bg-[#0d1230]/80 px-4 py-5 text-center">
        <p className="text-xs font-extrabold tracking-[0.18em] text-[#ff9a3d] uppercase">Toán tốc độ</p>
        <p className="font-display mt-1 text-3xl leading-tight font-extrabold text-foreground sm:text-4xl">{data.prompt}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.choices.map((choice, index) => (
          <button
            key={`${choice}-${index}`}
            type="button"
            onClick={() => {
              if (index === data.correctIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'h-16 text-2xl',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {choice}
          </button>
        ))}
      </div>
      <SubHint>Tính nhẩm thật nhanh — sai là ong ong ngay đó!</SubHint>
    </div>
  );
}

/* 2. stroop ---------------------------------------------------------- */

export function StroopView({ data, onPass, onWrong }: ChallengeViewProps<StroopChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const ink = COLOR_META[data.inkKey];
  const bg = COLOR_META[data.bgKey];

  return (
    <div className="space-y-4">
      <Prompt>
        {data.ask === 'ink' ? 'Màu CHỮ của từ này là màu gì?' : 'Màu NỀN phía sau từ này là màu gì?'}
      </Prompt>
      <div className="flex justify-center">
        <div
          className="flex h-32 w-full max-w-xs items-center justify-center rounded-3xl border-4 border-white/20 shadow-inner"
          style={{ backgroundColor: bg.hex }}
        >
          <span
            className="font-display px-4 text-center text-4xl leading-none font-extrabold sm:text-5xl"
            style={{ color: ink.hex }}
          >
            {data.word}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.choices.map((key, index) => {
          const meta = COLOR_META[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                if (index === data.correctIndex) {
                  onPass();
                } else {
                  setWrongIndex(index);
                  onWrong();
                  window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
                }
              }}
              style={{ backgroundColor: meta.hex, color: meta.text }}
              className={cn(
                'flex h-13 min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-white/25 px-3 text-sm font-extrabold uppercase shadow-[0_4px_0_0_rgba(0,0,0,0.35)] transition hover:brightness-110 active:scale-[0.98] sm:text-base',
                wrongIndex === index && 'ring-4 ring-red-400/70 brightness-90',
              )}
            >
              {meta.label}
            </button>
          );
        })}
      </div>
      <SubHint>Đừng để nghĩa của chữ đánh lừa đôi mắt nha!</SubHint>
    </div>
  );
}

/* 3. reverse_instruction --------------------------------------------- */

export function ReverseInstructionView({ data, onPass, onWrong }: ChallengeViewProps<ReverseInstructionChallenge>) {
  const [wrongId, setWrongId] = useState<string | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border-2 border-[#ff9a3d]/35 bg-[#2a1220]/70 px-4 py-4 text-center">
        <p className="font-display text-2xl leading-tight font-extrabold text-[#ffb347] text-glow-ember sm:text-3xl">
          {data.mainText}
        </p>
      </div>
      <div className="flex items-start gap-2 rounded-xl border border-dashed border-white/15 bg-[#0d1230]/70 px-3 py-2.5">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#ffd23f]" />
        <p className="text-[11.5px] leading-snug font-bold text-muted-foreground italic">{data.finePrint}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.buttons.map((button) => (
          <button
            key={button.id}
            type="button"
            onClick={() => {
              if (button.id === data.correctId) {
                onPass();
              } else {
                setWrongId(button.id);
                onWrong();
                window.setTimeout(() => setWrongId((current) => (current === button.id ? null : current)), 360);
              }
            }}
            className={cn(
              'flex h-15 min-h-12 items-center justify-center rounded-2xl border-2 px-3 text-base font-extrabold shadow-[0_4px_0_0_rgba(0,0,0,0.35)] transition hover:brightness-110 active:scale-[0.98] sm:text-lg',
              TONE_STYLES[button.tone],
              wrongId === button.id && 'ring-4 ring-white/70 brightness-90',
            )}
          >
            {button.label}
          </button>
        ))}
      </div>
      <SubHint>Chữ nhỏ cũng là chữ đó — đọc kỹ trước khi bấm!</SubHint>
    </div>
  );
}

/* 4. fake_math ------------------------------------------------------- */

export function FakeMathView({ data, onPass, onWrong }: ChallengeViewProps<FakeMathChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [showExplain, setShowExplain] = useState(false);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#ff9a3d]/25 bg-[#0d1230]/80 px-4 py-4 text-center">
        <p className="font-display text-xl leading-snug font-extrabold text-foreground sm:text-2xl">{data.question}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.choices.map((choice, index) => (
          <button
            key={`${choice}-${index}`}
            type="button"
            onClick={() => {
              if (index === data.correctIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                setShowExplain(true);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'min-h-15 py-3 text-sm sm:text-base',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {choice}
          </button>
        ))}
      </div>
      {showExplain && (
        <div className="animate-pop rounded-xl border border-[#ffd23f]/30 bg-[#ffd23f]/10 px-3 py-2 text-center text-xs font-bold text-[#ffe27a]">
          💡 {data.explain}
        </div>
      )}
    </div>
  );
}

/* 5. runaway_button -------------------------------------------------- */

const RUNAWAY_SPOTS: Array<[number, number]> = [
  [50, 52],
  [22, 24],
  [79, 26],
  [22, 78],
  [79, 76],
  [50, 86],
];

export function RunawayButtonView({ data, onPass }: ChallengeViewProps<RunawayButtonChallenge>) {
  const [attempts, setAttempts] = useState(0);
  const [spot, setSpot] = useState(0);
  const dodged = attempts > 0;

  return (
    <div className="space-y-3">
      <Prompt>{data.prompt}</Prompt>
      <div className="relative h-60 overflow-hidden rounded-3xl border-2 border-dashed border-white/15 bg-[#0b102c]/85">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,122,26,0.14),transparent_70%)]" />
        <motion.button
          type="button"
          onClick={() => {
            if (attempts < data.dodges) {
              sfx.click();
              let next = spot;
              while (next === spot) next = Math.floor(Math.random() * RUNAWAY_SPOTS.length);
              setSpot(next);
              setAttempts((value) => value + 1);
            } else {
              onPass();
            }
          }}
          animate={{
            left: `${RUNAWAY_SPOTS[spot][0]}%`,
            top: `${RUNAWAY_SPOTS[spot][1]}%`,
            rotate: dodged ? [0, -7, 7, 0] : 0,
            scale: attempts >= data.dodges ? [1, 1.08, 1] : 1,
          }}
          transition={{
            left: { type: 'spring', stiffness: 380, damping: 20 },
            top: { type: 'spring', stiffness: 380, damping: 20 },
            rotate: { duration: 0.35 },
            scale: { duration: 0.8, repeat: Infinity },
          }}
          style={{ left: '50%', top: '52%' }}
          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-[#ffe98a] bg-gradient-to-b from-[#ffe066] to-[#ffb81f] px-5 py-3 text-base font-extrabold whitespace-nowrap text-[#3a2200] shadow-gold active:scale-95 sm:text-lg"
        >
          {attempts >= data.dodges ? '👉 ' : ''}
          {data.label}
        </motion.button>
        <div className="absolute bottom-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[10.5px] font-bold text-muted-foreground">
          {attempts < data.dodges ? `Nó né rồi! Còn ${data.dodges - attempts} lần né nữa thôi...` : 'Lần này thì bắt được rồi — bấm đi!'}
        </div>
      </div>
      <div className="flex items-center justify-center gap-3">
        <ProgressDots total={data.dodges + 1} current={attempts} />
        <SubHint className="text-center">{data.hint}</SubHint>
      </div>
    </div>
  );
}

/* 6. emoji_count ----------------------------------------------------- */

export function EmojiCountView({ data, onPass, onWrong }: ChallengeViewProps<EmojiCountChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-3.5">
      <Prompt>
        Đếm xem có bao nhiêu <span className="text-2xl align-middle">{data.target}</span> trong bảng này?
      </Prompt>
      <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-white/10 bg-[#0b102c]/85 p-2.5 sm:gap-2">
        {data.grid.map((emoji, index) => (
          <div
            key={index}
            className="grid aspect-square place-items-center rounded-xl bg-white/[0.04] text-2xl leading-none sm:text-3xl"
          >
            {emoji}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {data.choices.map((count, index) => (
          <button
            key={count}
            type="button"
            onClick={() => {
              if (index === data.correctIndex) {
                onPass();
              } else {
                setWrongIndex(index);
                onWrong();
                window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
              }
            }}
            className={cn(
              choiceButtonClass,
              'h-13 text-2xl',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {count}
          </button>
        ))}
      </div>
    </div>
  );
}

/* 7. odd_emoji ------------------------------------------------------- */

export function OddEmojiView({ data, onPass, onWrong }: ChallengeViewProps<OddEmojiChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="grid grid-cols-4 gap-2 rounded-2xl border border-white/10 bg-[#0b102c]/85 p-2.5">
        {Array.from({ length: 16 }, (_, index) => {
          const emoji = index === data.oddIndex ? data.odd : data.base;
          return (
            <button
              key={index}
              type="button"
              onClick={() => {
                if (index === data.oddIndex) {
                  onPass();
                } else {
                  setWrongIndex(index);
                  onWrong();
                  window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
                }
              }}
              className={cn(
                'grid aspect-square place-items-center rounded-xl border-2 border-transparent bg-white/[0.04] text-3xl leading-none transition hover:border-[#ff9a3d]/50 hover:bg-[#ff7a1a]/10 active:scale-95 sm:text-4xl',
                wrongIndex === index && 'border-red-400/80 bg-red-500/20',
              )}
              aria-label={`Ô ${index + 1}`}
            >
              {emoji}
            </button>
          );
        })}
      </div>
      <SubHint>Hai cái nhìn giống lắm đó — soi thật kỹ nha!</SubHint>
    </div>
  );
}

/* 8. wire_cut -------------------------------------------------------- */

export function WireCutView({ data, onPass, onWrong }: ChallengeViewProps<WireCutChallenge>) {
  const [wrongColor, setWrongColor] = useState<string | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border-2 border-dashed border-[#ffd23f]/35 bg-[#ffd23f]/[0.07] px-4 py-3.5 text-center">
        <p className="text-sm leading-snug font-extrabold text-[#ffe27a] sm:text-base">📜 {data.riddle}</p>
      </div>
      <div className="space-y-2.5">
        {data.wires.map((wire) => (
          <button
            key={wire.color}
            type="button"
            onClick={() => {
              if (wire.color === data.safeColor) {
                onPass();
              } else {
                setWrongColor(wire.color);
                onWrong();
                window.setTimeout(() => setWrongColor((current) => (current === wire.color ? null : current)), 450);
              }
            }}
            className={cn(
              'group relative flex h-14 w-full items-center justify-between overflow-hidden rounded-2xl border-2 border-white/15 bg-[#0b102c] px-4 text-left transition hover:-translate-y-0.5 hover:border-white/35 active:translate-y-0',
              wrongColor === wire.color && 'border-red-400/80',
            )}
          >
            <span className="relative z-10 flex items-center gap-2 text-sm font-extrabold text-foreground">
              <Scissors className="size-4 text-white/70" /> {wire.label}
            </span>
            <span
              className="absolute inset-y-2 right-4 left-32 rounded-full opacity-90 shadow-[0_0_18px_rgba(255,255,255,0.15)] transition group-hover:opacity-100 sm:left-44"
              style={{ backgroundColor: wire.hex }}
            />
            {wrongColor === wire.color && (
              <span className="relative z-10 text-xs font-extrabold text-red-200">⚡ Giật rồi!</span>
            )}
          </button>
        ))}
      </div>
      <SubHint>Chỉ có 1 sợi dây an toàn — đọc kỹ câu đố trước khi cắt!</SubHint>
    </div>
  );
}

/* 9. number_order ---------------------------------------------------- */

export function NumberOrderView({ data, onPass, onWrong }: ChallengeViewProps<NumberOrderChallenge>) {
  const [nextIndex, setNextIndex] = useState(0);
  const [wrongNumber, setWrongNumber] = useState<number | null>(null);
  const sorted = [...data.numbers].sort((a, b) => a - b);

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex flex-wrap justify-center gap-2.5">
        {data.numbers.map((number, index) => {
          const done = nextIndex > 0 && number < sorted[nextIndex];
          return (
            <button
              key={`${number}-${index}`}
              type="button"
              onClick={() => {
                if (number === sorted[nextIndex]) {
                  const next = nextIndex + 1;
                  if (next >= sorted.length) {
                    onPass();
                  } else {
                    sfx.click();
                    setNextIndex(next);
                  }
                } else {
                  setWrongNumber(number);
                  setNextIndex(0);
                  onWrong();
                  window.setTimeout(() => setWrongNumber((current) => (current === number ? null : current)), 400);
                }
              }}
              className={cn(
                'grid h-16 w-[calc(33.333%-0.5rem)] min-w-20 place-items-center rounded-2xl border-2 border-white/12 bg-white/[0.06] text-2xl font-extrabold text-foreground transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-95 sm:w-24 sm:text-3xl',
                done && 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
                wrongNumber === number && 'border-red-400/80 bg-red-500/20 text-red-100',
              )}
            >
              {number}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <ProgressDots total={sorted.length} current={nextIndex} />
        <SubHint>Bấm sai là quay về vạch xuất phát đó nha!</SubHint>
      </div>
    </div>
  );
}

/* 10. unscramble_word ------------------------------------------------ */

export function UnscrambleWordView({ data, onPass, onWrong }: ChallengeViewProps<UnscrambleWordChallenge>) {
  const chars = visibleChars(data.answer);
  const letters = chars.filter((ch) => ch !== ' ');
  const [picked, setPicked] = useState<string[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const pickedChars = picked.map((id) => data.tiles.find((tile) => tile.id === id)?.ch ?? '');
  const expected = letters[picked.length];

  let letterCursor = 0;

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border border-[#ff9a3d]/25 bg-[#0d1230]/80 px-4 py-3 text-center">
        <p className="text-sm font-extrabold text-[#ffe9c7]">💡 {data.hint}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {chars.map((ch, index) => {
          if (ch === ' ') return <span key={`space-${index}`} className="w-3" />;
          const slotIndex = letterCursor;
          letterCursor += 1;
          const filled = pickedChars[slotIndex];
          return (
            <span
              key={`slot-${index}`}
              className={cn(
                'grid h-11 min-w-9 place-items-center rounded-xl border-2 px-1.5 text-xl font-extrabold sm:h-12 sm:min-w-10 sm:text-2xl',
                filled
                  ? 'border-[#ffd23f]/60 bg-[#ffd23f]/15 text-[#ffe27a]'
                  : 'border-dashed border-white/20 bg-white/[0.04] text-white/25',
              )}
            >
              {filled ?? '•'}
            </span>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {data.tiles.map((tile) => {
          const used = picked.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              disabled={used}
              onClick={() => {
                if (used) return;
                if (tile.ch !== expected) {
                  setPicked([]);
                  setWrongId(tile.id);
                  onWrong();
                  window.setTimeout(() => setWrongId((current) => (current === tile.id ? null : current)), 400);
                  return;
                }
                const next = [...picked, tile.id];
                if (next.length === letters.length) {
                  onPass();
                } else {
                  sfx.click();
                  setPicked(next);
                }
              }}
              className={cn(
                'grid h-13 min-h-12 min-w-12 place-items-center rounded-2xl border-2 border-white/12 bg-[#0b102c] px-3 text-xl font-extrabold text-foreground transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-95 disabled:pointer-events-none disabled:opacity-25 sm:text-2xl',
                wrongId === tile.id && 'border-red-400/80 bg-red-500/20',
              )}
            >
              {tile.ch}
            </button>
          );
        })}
      </div>
      <div className="flex justify-center">
        <Badge variant="secondary" className="normal-case tracking-normal">
          Đã ghép {picked.length}/{letters.length} chữ
        </Badge>
      </div>
    </div>
  );
}
