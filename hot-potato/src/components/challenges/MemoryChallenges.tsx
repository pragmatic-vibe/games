'use client';

import { useEffect, useRef, useState } from 'react';

import { Prompt, ProgressDots, SubHint, choiceButtonClass, type ChallengeViewProps } from './shared';
import { Badge } from '@/components/ui/badge';
import { sfx } from '@/lib/sound';
import type {
  FlashMemoryChallenge,
  MissingItemChallenge,
  QuickMazeChallenge,
  ShadowMatchChallenge,
  UpsideDownReadChallenge,
} from '@/lib/types';
import { cn } from '@/lib/utils';

/* 21. flash_memory --------------------------------------------------- */

export function FlashMemoryView({ data, onPass, onWrong }: ChallengeViewProps<FlashMemoryChallenge>) {
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [entered, setEntered] = useState<number[]>([]);
  const doneRef = useRef(false);
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase('input'), data.showMs);
    return () => window.clearTimeout(timer);
  }, [data.showMs]);

  return (
    <div className="space-y-4">
      <Prompt>
        {phase === 'show' ? '👀 Ghi nhớ 4 chữ số này thật nhanh!' : 'Nhập lại 4 chữ số theo đúng thứ tự vừa thấy!'}
      </Prompt>
      <div className="flex justify-center gap-2">
        {data.digits.map((digit, index) => {
          const filled = phase === 'input' && entered[index] !== undefined;
          return (
            <div
              key={index}
              className={cn(
                'grid h-16 w-14 place-items-center rounded-2xl border-2 text-3xl font-extrabold tabular-nums transition sm:h-18 sm:w-16 sm:text-4xl',
                phase === 'show'
                  ? 'border-[#ffd23f]/70 bg-[#ffd23f]/15 text-[#ffe27a] shadow-gold'
                  : filled
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-dashed border-white/20 bg-white/[0.04] text-white/25',
              )}
            >
              {phase === 'show' ? digit : (entered[index] ?? '•')}
            </div>
          );
        })}
      </div>
      {phase === 'input' ? (
        <>
          <div className="mx-auto grid max-w-xs grid-cols-5 gap-2">
            {data.keypad.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => {
                  if (doneRef.current) return;
                  const expected = data.digits[entered.length];
                  if (digit !== expected) {
                    setEntered([]);
                    onWrong();
                    return;
                  }
                  const next = [...entered, digit];
                  if (next.length === data.digits.length) {
                    doneRef.current = true;
                    onPass();
                  } else {
                    sfx.click();
                    setEntered(next);
                  }
                }}
                className="grid h-13 min-h-12 place-items-center rounded-xl border-2 border-white/12 bg-[#0b102c] text-xl font-extrabold text-foreground transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-95"
              >
                {digit}
              </button>
            ))}
          </div>
          <ProgressDots total={data.digits.length} current={entered.length} />
          <SubHint>Bấm sai số nào là phải nhập lại từ đầu đó!</SubHint>
        </>
      ) : (
        <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/10 bg-[#0b102c]/60">
          <span className="text-3xl" aria-hidden="true">
            🧠
          </span>
          <p className="text-xs font-bold text-muted-foreground">Bàn phím sẽ hiện ra ngay khi số biến mất...</p>
        </div>
      )}
    </div>
  );
}

/* 22. missing_item --------------------------------------------------- */

export function MissingItemView({ data, onPass, onWrong }: ChallengeViewProps<MissingItemChallenge>) {
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const doneRef = useRef(false);
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase('input'), data.showMs);
    return () => window.clearTimeout(timer);
  }, [data.showMs]);

  return (
    <div className="space-y-4">
      {phase === 'show' ? (
        <>
          <Prompt>👀 Ghi nhớ 4 emoji này trong 1,5 giây!</Prompt>
          <div className="mx-auto grid max-w-xs grid-cols-2 gap-2.5">
            {data.shown.map((emoji, index) => (
              <div
                key={`${emoji}-${index}`}
                className="grid h-24 place-items-center rounded-2xl border-2 border-[#ffd23f]/45 bg-[#ffd23f]/10 text-5xl shadow-[0_0_20px_rgba(255,210,63,0.15)]"
              >
                {emoji}
              </div>
            ))}
          </div>
          <SubHint>Sắp có một emoji biến mất đó...</SubHint>
        </>
      ) : (
        <>
          <Prompt>Cái nào đã biến mất khỏi đây?</Prompt>
          <div className="grid grid-cols-4 gap-2">
            {data.remaining.map((emoji, index) => (
              <div
                key={`${emoji}-${index}`}
                className="grid h-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-3xl"
              >
                {emoji}
              </div>
            ))}
            <div className="grid h-16 place-items-center rounded-2xl border-2 border-dashed border-[#ff9a3d]/50 bg-[#ff7a1a]/10 text-3xl">
              ❓
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {data.choices.map((emoji, index) => (
              <button
                key={`${emoji}-${index}`}
                type="button"
                onClick={() => {
                  if (doneRef.current) return;
                  if (index === data.correctIndex) {
                    doneRef.current = true;
                    onPass();
                  } else {
                    setWrongIndex(index);
                    onWrong();
                    window.setTimeout(() => setWrongIndex((current) => (current === index ? null : current)), 360);
                  }
                }}
                className={cn(
                  'grid h-16 place-items-center rounded-2xl border-2 border-white/12 bg-[#0b102c] text-4xl transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-95',
                  wrongIndex === index && 'border-red-400/80 bg-red-500/20',
                )}
                aria-label={`Emoji ${index + 1}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <Badge variant="secondary" className="mx-auto normal-case tracking-normal">
            Chọn emoji đã biến mất
          </Badge>
        </>
      )}
    </div>
  );
}

/* 23. quick_maze ----------------------------------------------------- */

export function QuickMazeView({ data, onPass, onWrong }: ChallengeViewProps<QuickMazeChallenge>) {
  const [phase, setPhase] = useState<'show' | 'input'>('show');
  const [entered, setEntered] = useState<number[]>([]);
  const doneRef = useRef(false);
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase('input'), data.showMs);
    return () => window.clearTimeout(timer);
  }, [data.showMs]);

  return (
    <div className="space-y-3.5">
      <Prompt>{phase === 'show' ? '👀 Nhớ đường đi 3 ô đang sáng lên!' : data.prompt}</Prompt>
      <div className="mx-auto grid max-w-[270px] grid-cols-3 gap-2.5">
        {Array.from({ length: 9 }, (_, cell) => {
          const pathIndex = data.path.indexOf(cell);
          const inPath = pathIndex >= 0;
          const enteredIndex = entered.indexOf(cell);
          const showGlow = phase === 'show' && inPath;
          const showDone = phase === 'input' && enteredIndex >= 0;
          return (
            <button
              key={cell}
              type="button"
              disabled={phase === 'show'}
              onClick={() => {
                if (phase !== 'input' || doneRef.current) return;
                const expected = data.path[entered.length];
                if (cell !== expected) {
                  setEntered([]);
                  onWrong();
                  return;
                }
                const next = [...entered, cell];
                if (next.length === data.path.length) {
                  doneRef.current = true;
                  onPass();
                } else {
                  sfx.click();
                  setEntered(next);
                }
              }}
              className={cn(
                'relative grid aspect-square place-items-center rounded-2xl border-2 text-2xl font-extrabold transition-all duration-200',
                showGlow
                  ? 'scale-[1.04] border-[#ffe98a] bg-gradient-to-br from-[#ffe066] to-[#ff8a1f] text-[#2a0f00] shadow-gold'
                  : 'border-white/10 bg-[#0b102c] text-white/20',
                phase === 'input' && inPath && !showDone && 'border-white/15 bg-white/[0.05] hover:border-[#ff9a3d]/50',
                showDone && 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
              )}
              aria-label={`Ô ${cell + 1}`}
            >
              {showGlow ? pathIndex + 1 : showDone ? '✓' : '·'}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <ProgressDots total={3} current={entered.length} />
        <SubHint>{phase === 'show' ? 'Chuẩn bị tay đi...' : 'Chạm 3 ô theo đúng thứ tự vừa sáng!'}</SubHint>
      </div>
    </div>
  );
}

/* 24. upside_down_read ----------------------------------------------- */

export function UpsideDownReadView({ data, onPass, onWrong }: ChallengeViewProps<UpsideDownReadChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex min-h-28 items-center justify-center rounded-2xl border-2 border-dashed border-[#ffd23f]/35 bg-[#0b102c]/85 px-4 py-5">
        <p className="font-display rotate-180 text-3xl leading-none font-extrabold tracking-wide text-[#ffe27a] text-glow-gold sm:text-4xl">
          {data.word}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {data.choices.map((choice, index) => (
          <button
            key={choice}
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
              'h-14 text-base',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20 text-red-100',
            )}
          >
            {choice}
          </button>
        ))}
      </div>
      <SubHint>Xoay đầu 180° trong tưởng tượng… hoặc nghiêng đầu thật cũng được 😄</SubHint>
    </div>
  );
}

/* 25. shadow_match --------------------------------------------------- */

export function ShadowMatchView({ data, onPass, onWrong }: ChallengeViewProps<ShadowMatchChallenge>) {
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-center gap-2">
        <Prompt>Đây là bóng của emoji nào?</Prompt>
        <Badge variant="gold" className="tracking-normal normal-case">
          Gợi ý: {data.hint}
        </Badge>
      </div>
      <div className="flex justify-center">
        <div className="grid size-32 place-items-center rounded-3xl border-2 border-white/30 bg-gradient-to-b from-[#dbe3ff] to-[#98a4d8] shadow-[inset_0_2px_18px_rgba(0,0,0,0.25)] sm:size-36">
          <span className="text-7xl leading-none brightness-0 sm:text-8xl" aria-hidden="true">
            {data.answer}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {data.choices.map((emoji, index) => (
          <button
            key={`${emoji}-${index}`}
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
              'grid h-16 place-items-center rounded-2xl border-2 border-white/12 bg-[#0b102c] text-4xl transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-95',
              wrongIndex === index && 'border-red-400/80 bg-red-500/20',
            )}
            aria-label={`Lựa chọn ${index + 1}`}
          >
            {emoji}
          </button>
        ))}
      </div>
      <SubHint>Soi bóng kỹ nha — mấy emoji này nhìn hao hao nhau lắm!</SubHint>
    </div>
  );
}
