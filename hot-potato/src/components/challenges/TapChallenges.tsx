'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Hand, MousePointer2 } from 'lucide-react';

import { Prompt, ProgressDots, SubHint, choiceButtonClass, type ChallengeViewProps } from './shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { sfx } from '@/lib/sound';
import type {
  HoldButtonChallenge,
  PanicSliderChallenge,
  QuickTypingChallenge,
  RapidTapChallenge,
  ScratchRevealChallenge,
} from '@/lib/types';
import { cn, normalizeAnswer, randomInt } from '@/lib/utils';

/* 11. rapid_tap ------------------------------------------------------ */

export function RapidTapView({ data, onPass }: ChallengeViewProps<RapidTapChallenge>) {
  const [taps, setTaps] = useState(0);
  const passedRef = useRef(false);
  const remaining = Math.max(0, data.targetTaps - taps);

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex justify-center">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            if (passedRef.current) return;
            sfx.click();
            const next = taps + 1;
            setTaps(next);
            if (next >= data.targetTaps) {
              passedRef.current = true;
              onPass();
            }
          }}
          className="relative grid size-44 place-items-center rounded-full border-4 border-[#ffe98a]/70 bg-[radial-gradient(circle_at_35%_28%,#ffe066,#ff8a1f_55%,#d63d12)] text-[#2a0f00] shadow-boom transition active:shadow-none sm:size-48"
        >
          <span className="pointer-events-none flex flex-col items-center gap-0.5">
            <span className="text-5xl leading-none" aria-hidden="true">
              {data.emoji}
            </span>
            <span className="font-arcade mt-1 text-xl font-extrabold sm:text-2xl">{data.label}</span>
            <span className="text-xs font-extrabold text-[#4a1a00]/80">Còn {remaining} cái nữa!</span>
          </span>
          <span className="pointer-events-none absolute -top-2 -right-1 grid size-10 place-items-center rounded-full border-2 border-white bg-[#141a3c] text-base font-extrabold text-[#ffd23f]">
            {taps}
          </span>
        </motion.button>
      </div>
      <ProgressDots total={data.targetTaps} current={taps} />
      <SubHint>Đập thật lực, đừng để bom nguội mất!</SubHint>
    </div>
  );
}

/* 12. panic_slider --------------------------------------------------- */

export function PanicSliderView({ data, onPass }: ChallengeViewProps<PanicSliderChallenge>) {
  const [value, setValue] = useState(8);
  const passedRef = useRef(false);
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;
  const inZone = value >= data.zoneStart && value <= data.zoneEnd;

  useEffect(() => {
    if (!inZone || passedRef.current) return;
    const timer = window.setTimeout(() => {
      if (passedRef.current) return;
      passedRef.current = true;
      onPassRef.current();
    }, data.holdMs);
    return () => window.clearTimeout(timer);
  }, [inZone, data.holdMs]);

  return (
    <div className="space-y-4">
      <Prompt>{data.prompt}</Prompt>
      <div className="rounded-2xl border border-white/10 bg-[#0b102c]/85 px-4 py-5">
        <div className="relative mb-5 h-7 rounded-full border border-white/15 bg-white/[0.06]">
          <div
            className="absolute inset-y-0 rounded-full border-2 border-emerald-200/70 bg-emerald-400/45 shadow-[0_0_22px_rgba(74,222,128,0.55)]"
            style={{ left: `${data.zoneStart}%`, width: `${data.zoneEnd - data.zoneStart}%` }}
          />
          <span
            className="absolute top-1/2 -translate-y-1/2 text-lg transition-[left] duration-75"
            style={{ left: `calc(${value}% - 10px)` }}
            aria-hidden="true"
          >
            {inZone ? '✅' : '🎯'}
          </span>
          {/* hold progress inside zone */}
          <div
            className="absolute inset-y-1 left-1 rounded-full bg-gradient-to-r from-[#ffe066] to-[#4ade80] opacity-80"
            style={{
              width: inZone ? 'calc(100% - 0.5rem)' : '0%',
              transition: inZone ? `width ${data.holdMs}ms linear` : 'none',
            }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          onChange={(event) => setValue(Number(event.target.value))}
          aria-label="Kéo thanh vào vùng xanh"
          className="panic-range"
        />
        <div className="mt-1 flex items-center justify-between text-[11px] font-extrabold text-muted-foreground">
          <span>0%</span>
          <span className={cn('tabular-nums', inZone ? 'text-emerald-300' : 'text-[#ffb347]')}>
            {inZone ? 'Giữ yên nào... ' : 'Vào vùng xanh đi! '}
            {value}%
          </span>
          <span>100%</span>
        </div>
      </div>
      <div className="flex items-center justify-center gap-2">
        <MousePointer2 className="size-4 text-[#ffb347]" />
        <SubHint>Vùng xanh: {data.zoneStart}% – {data.zoneEnd}% · giữ yên {data.holdMs / 1000} giây</SubHint>
      </div>
    </div>
  );
}

/* 13. hold_button ---------------------------------------------------- */

export function HoldButtonView({ data, onPass, onWrong }: ChallengeViewProps<HoldButtonChallenge>) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const holdingRef = useRef(false);
  const startedAtRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const stopLoop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => stopLoop, []);

  const beginHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (doneRef.current || holdingRef.current) return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore pointer capture failures.
    }
    holdingRef.current = true;
    setHolding(true);
    startedAtRef.current = performance.now();
    const tick = (now: number) => {
      if (!holdingRef.current) return;
      const next = Math.min(1, (now - startedAtRef.current) / data.holdMs);
      setProgress(next);
      if (next >= 1) {
        doneRef.current = true;
        holdingRef.current = false;
        setHolding(false);
        stopLoop();
        onPass();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    stopLoop();
    rafRef.current = requestAnimationFrame(tick);
  };

  const cancelHold = () => {
    if (!holdingRef.current || doneRef.current) return;
    holdingRef.current = false;
    setHolding(false);
    setProgress(0);
    stopLoop();
    onWrong();
  };

  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="space-y-4">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex justify-center">
        <div className="relative grid size-44 place-items-center sm:size-48">
          <svg viewBox="0 0 128 128" className="absolute inset-0 size-full -rotate-90">
            <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="10" />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke={progress >= 1 ? '#4ade80' : '#ffb347'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
            />
          </svg>
          <button
            type="button"
            onPointerDown={beginHold}
            onPointerUp={cancelHold}
            onPointerCancel={cancelHold}
            onLostPointerCapture={cancelHold}
            onContextMenu={(event) => event.preventDefault()}
            className={cn(
              'grid size-32 touch-none place-items-center rounded-full border-4 text-center text-sm leading-tight font-extrabold transition select-none sm:size-36',
              holding
                ? 'scale-95 border-[#ffe98a] bg-[radial-gradient(circle_at_35%_28%,#ffe066,#ff8a1f_60%,#d63d12)] text-[#2a0f00] shadow-inner'
                : 'border-[#ff9a3d]/50 bg-[#1a1640] text-[#ffe27a] shadow-ember active:scale-95',
            )}
          >
            <span className="flex flex-col items-center gap-1 px-3">
              <Hand className="size-6" />
              <span>{data.label}</span>
              <span className="text-[10px] font-bold opacity-80">
                {holding ? `${Math.round(progress * 100)}%` : 'Ấn giữ'}
              </span>
            </span>
          </button>
        </div>
      </div>
      <SubHint>Nhả tay sớm là thanh reset về 0 đó nha! Giữ đủ {(data.holdMs / 1000).toFixed(1)} giây.</SubHint>
    </div>
  );
}

/* 14. scratch_reveal ------------------------------------------------- */

export function ScratchRevealView({ data, onPass }: ChallengeViewProps<ScratchRevealChallenge>) {
  const [rubs, setRubs] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const rubsRef = useRef(0);
  const draggingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const distanceRef = useRef(0);

  const addRub = () => {
    if (rubsRef.current >= data.rubsNeeded) return;
    rubsRef.current += 1;
    setRubs(rubsRef.current);
    sfx.click();
    if (rubsRef.current >= data.rubsNeeded) setRevealed(true);
  };

  return (
    <div className="space-y-3">
      <Prompt>{data.prompt}</Prompt>
      <div className="relative h-60 overflow-hidden rounded-3xl border-2 border-white/10 bg-[#0b102c]">
        {/* Hidden layer */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <span
            className={cn('text-6xl transition duration-300', revealed ? 'scale-100 opacity-100' : 'scale-90 opacity-60 blur-sm')}
            aria-hidden="true"
          >
            {data.hiddenEmoji}
          </span>
          {revealed ? (
            <Button
              type="button"
              variant="accent"
              size="lg"
              onClick={() => onPass()}
              className="animate-pop min-h-13 px-8 text-lg"
            >
              🚀 {data.revealLabel}
            </Button>
          ) : (
            <p className="text-xs font-bold text-muted-foreground">Cào lớp băng để lộ nút bí mật...</p>
          )}
        </div>

        {/* Frosted overlay */}
        <div
          role="button"
          tabIndex={revealed ? -1 : 0}
          aria-label="Cào lớp băng"
          onPointerDown={(event) => {
            if (revealed) return;
            event.preventDefault();
            draggingRef.current = true;
            lastPointRef.current = { x: event.clientX, y: event.clientY };
            distanceRef.current = 0;
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              // Ignore.
            }
            addRub();
          }}
          onPointerMove={(event) => {
            if (!draggingRef.current || revealed) return;
            const last = lastPointRef.current;
            if (!last) return;
            const dx = event.clientX - last.x;
            const dy = event.clientY - last.y;
            distanceRef.current += Math.hypot(dx, dy);
            lastPointRef.current = { x: event.clientX, y: event.clientY };
            if (distanceRef.current >= 56) {
              distanceRef.current = 0;
              addRub();
            }
          }}
          onPointerUp={() => {
            draggingRef.current = false;
            lastPointRef.current = null;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
            lastPointRef.current = null;
          }}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !revealed) {
              event.preventDefault();
              addRub();
            }
          }}
          className={cn(
            'absolute inset-0 flex touch-none flex-col items-center justify-center gap-1.5 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#a9c4f5_0%,#dbe6ff_35%,#93a9de_70%,#c8d7fb_100%)] text-center transition-opacity duration-300 select-none',
            revealed ? 'pointer-events-none opacity-0' : 'opacity-100',
          )}
          style={{ opacity: revealed ? 0 : Math.max(0.3, 1 - (rubs / data.rubsNeeded) * 0.7) }}
        >
          <span className="text-4xl" aria-hidden="true">
            🧊
          </span>
          <span className="font-display text-lg font-extrabold text-[#1d2a55]">CÀO! CÀO! CÀO!</span>
          <span className="rounded-full bg-[#1d2a55]/15 px-3 py-1 text-xs font-extrabold text-[#1d2a55]">
            Còn {Math.max(0, data.rubsNeeded - rubs)} lần cào
          </span>
        </div>
      </div>
      <SubHint>Chạm hoặc vuốt qua lại trên lớp băng — cào đủ {data.rubsNeeded} lần là lộ nút!</SubHint>
    </div>
  );
}

/* 15. quick_typing --------------------------------------------------- */

export function QuickTypingView({ data, onPass, onWrong }: ChallengeViewProps<QuickTypingChallenge>) {
  const [typed, setTyped] = useState('');
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const doneRef = useRef(false);
  const expectedWords = data.phrase.split(' ');
  const targetNorm = normalizeAnswer(data.phrase);
  const pickedWords = pickedIds.map((id) => data.tiles.find((tile) => tile.id === id)?.word ?? '');

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onPass();
  };

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="rounded-2xl border-2 border-dashed border-[#ffd23f]/40 bg-[#ffd23f]/[0.07] px-4 py-3 text-center">
        <p className="font-display text-xl leading-tight font-extrabold tracking-wide text-[#ffe27a] sm:text-2xl">
          {data.phrase}
        </p>
      </div>

      {/* assembled words */}
      <div className="flex min-h-12 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#0b102c]/70 px-3 py-2">
        {pickedWords.length === 0 ? (
          <span className="text-xs font-bold text-muted-foreground">Bấm các từ bên dưới hoặc gõ vào ô nhập...</span>
        ) : (
          pickedWords.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className="rounded-xl border border-[#ff9a3d]/45 bg-[#ff7a1a]/15 px-2.5 py-1 text-sm font-extrabold text-[#ffd9b0]"
            >
              {word}
            </span>
          ))
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {data.tiles.map((tile) => {
          const used = pickedIds.includes(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              disabled={used}
              onClick={() => {
                if (used || doneRef.current) return;
                const nextIds = [...pickedIds, tile.id];
                const nextWords = nextIds.map((id) => data.tiles.find((item) => item.id === id)?.word ?? '');
                const nextNorm = normalizeAnswer(nextWords.join(' '));
                if (nextNorm === targetNorm) {
                  sfx.click();
                  finish();
                } else if (targetNorm.startsWith(`${nextNorm} `)) {
                  sfx.click();
                  setPickedIds(nextIds);
                } else {
                  setPickedIds([]);
                  onWrong();
                }
              }}
              className={cn(
                choiceButtonClass,
                'h-12 w-auto min-w-16 px-4 text-base',
                used && 'pointer-events-none opacity-25',
              )}
            >
              {tile.word}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <Input
          value={typed}
          onChange={(event) => {
            if (doneRef.current) return;
            const next = event.target.value;
            setTyped(next);
            if (normalizeAnswer(next) === targetNorm) finish();
          }}
          placeholder="Hoặc gõ cả câu vào đây..."
          aria-label="Gõ câu tiếng Việt"
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={80}
          className="text-center font-extrabold uppercase"
        />
        <SubHint>Không cần gõ dấu cũng được — miễn đúng thứ tự từ là qua!</SubHint>
      </div>
      <div className="flex justify-center">
        <ProgressDots total={expectedWords.length} current={pickedWords.length} />
      </div>
    </div>
  );
}
