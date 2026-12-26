'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Wind } from 'lucide-react';

import { Prompt, ProgressDots, SubHint, type ChallengeViewProps } from './shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { sfx } from '@/lib/sound';
import type {
  PumpBalloonChallenge,
  SteadyTiltChallenge,
  StopTheBarChallenge,
  VaultDialChallenge,
  WhackABugChallenge,
} from '@/lib/types';
import { clamp, cn, randomInt } from '@/lib/utils';

/* 16. stop_the_bar --------------------------------------------------- */

export function StopTheBarView({ data, onPass, onWrong }: ChallengeViewProps<StopTheBarChallenge>) {
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  const dirRef = useRef(1);
  const passedRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      let next = posRef.current + dirRef.current * data.speedPctPerSec * dt;
      if (next >= 100) {
        next = 100;
        dirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        dirRef.current = 1;
      }
      posRef.current = next;
      setPos(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [data.speedPctPerSec]);

  return (
    <div className="space-y-4">
      <Prompt>{data.prompt}</Prompt>
      <div className="rounded-2xl border border-white/10 bg-[#0b102c]/85 px-4 py-6">
        <div className="relative h-10 rounded-full border border-white/15 bg-white/[0.05]">
          <div
            className="absolute inset-y-0 rounded-md border-x-2 border-emerald-200/70 bg-emerald-400/45 shadow-[0_0_22px_rgba(74,222,128,0.5)]"
            style={{ left: `${data.zoneStart}%`, width: `${data.zoneEnd - data.zoneStart}%` }}
          />
          <div
            className="absolute -top-2 -bottom-2 w-1.5 -translate-x-1/2 rounded-full bg-[#ffe066] shadow-[0_0_14px_rgba(255,210,63,0.95)]"
            style={{ left: `${pos}%` }}
          >
            <span className="absolute -top-7 left-1/2 -translate-x-1/2 text-base" aria-hidden="true">
              🎯
            </span>
          </div>
        </div>
        <div className="mt-3 flex justify-between text-[11px] font-extrabold text-muted-foreground">
          <span>0%</span>
          <span className="text-emerald-300">
            Vùng vàng: {data.zoneStart}% – {data.zoneEnd}%
          </span>
          <span>100%</span>
        </div>
      </div>
      <Button
        type="button"
        variant="accent"
        size="xl"
        onClick={() => {
          if (passedRef.current) return;
          const current = posRef.current;
          if (current >= data.zoneStart && current <= data.zoneEnd) {
            passedRef.current = true;
            onPass();
          } else {
            onWrong();
          }
        }}
        className="min-h-14 w-full text-lg"
      >
        🛑 {data.label}
      </Button>
      <SubHint>Canh con trỏ lướt vào vùng xanh rồi bấm thật dứt khoát!</SubHint>
    </div>
  );
}

/* 17. pump_balloon --------------------------------------------------- */

export function PumpBalloonView({ data, onPass, onWrong }: ChallengeViewProps<PumpBalloonChallenge>) {
  const [percent, setPercent] = useState(0);
  const [popText, setPopText] = useState<string | null>(null);
  const [pumpKey, setPumpKey] = useState(0);
  const popTimerRef = useRef<number | null>(null);
  const passedRef = useRef(false);
  const inZone = percent >= data.safeMin && percent <= data.safeMax;

  useEffect(() => {
    return () => {
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const handlePump = () => {
    if (passedRef.current) return;
    sfx.click();
    const next = percent + randomInt(4, 9);
    if (next > data.safeMax) {
      setPercent(0);
      setPopText(data.popPhrase);
      setPumpKey((key) => key + 1);
      onWrong();
      if (popTimerRef.current !== null) window.clearTimeout(popTimerRef.current);
      popTimerRef.current = window.setTimeout(() => {
        setPopText(null);
        popTimerRef.current = null;
      }, 1000);
      return;
    }
    setPercent(next);
  };

  return (
    <div className="space-y-3">
      <Prompt>{data.prompt}</Prompt>
      <div className="relative flex h-56 items-end justify-center overflow-hidden rounded-3xl border border-white/10 bg-[#0b102c]/85 px-4 pb-4">
        <div className="absolute top-3 left-3">
          <Badge variant={inZone ? 'mint' : 'outline'} className="tracking-normal normal-case">
            Vùng an toàn: {data.safeMin}% – {data.safeMax}%
          </Badge>
        </div>
        <div className="absolute top-3 right-3 font-arcade text-3xl font-extrabold tabular-nums text-[#ffe27a]">
          {percent}%
        </div>
        {popText ? (
          <motion.div
            key={pumpKey}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.8, 1.25, 1], opacity: 1, rotate: [0, -6, 6, 0] }}
            transition={{ duration: 0.45 }}
            className="mb-14 text-center"
          >
            <p className="text-5xl" aria-hidden="true">
              💥
            </p>
            <p className="font-display mt-1 text-xl font-extrabold text-[#ffb347]">{popText}</p>
            <p className="text-xs font-bold text-muted-foreground">Bơm lại từ đầu nào!</p>
          </motion.div>
        ) : (
          <motion.div
            animate={{
              scale: 0.72 + (percent / 100) * 0.58,
              rotate: [0, percent > 70 ? -3 : -1.2, percent > 70 ? 3 : 1.2, 0],
            }}
            transition={{
              scale: { type: 'spring', stiffness: 260, damping: 18 },
              rotate: { duration: Math.max(0.35, 1.6 - percent / 100), repeat: Infinity },
            }}
            className="relative mb-9 grid size-36 place-items-center"
          >
            <span className="text-[7rem] leading-none drop-shadow-[0_0_22px_rgba(255,122,26,0.45)]" aria-hidden="true">
              {data.balloonEmoji}
            </span>
            <span className="absolute -bottom-1 text-xs font-extrabold text-[#ffb347]">
              {percent >= data.safeMax ? 'Căng lắm rồi!' : percent >= data.safeMin ? 'Đủ căng — chuyền đi!' : 'Bơm thêm đi!'}
            </span>
          </motion.div>
        )}
        <div className="pointer-events-none absolute right-4 bottom-4 left-4 h-2.5 rounded-full bg-white/[0.07]">
          <div
            className="absolute inset-y-0 rounded-full border border-emerald-200/60 bg-emerald-400/35"
            style={{ left: `${data.safeMin}%`, width: `${data.safeMax - data.safeMin}%` }}
          />
          <div
            className={cn(
              'absolute -top-1 h-4.5 w-4.5 -translate-x-1/2 rounded-full border-2 border-white transition-[left] duration-150',
              inZone ? 'bg-emerald-400' : 'bg-[#ffb347]',
            )}
            style={{ left: `${percent}%` }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button type="button" variant="secondary" size="lg" onClick={handlePump} className="min-h-13">
          💨 BƠM THÊM!
        </Button>
        <Button
          type="button"
          variant="accent"
          size="lg"
          disabled={!inZone || passedRef.current}
          onClick={() => {
            if (!inZone || passedRef.current) return;
            passedRef.current = true;
            onPass();
          }}
          className="min-h-13"
        >
          🚀 TRUYỀN BOM!
        </Button>
      </div>
      <SubHint>Bơm tới vùng xanh 80–95% rồi bấm TRUYỀN BOM — bơm lố là nổ banh xác đó!</SubHint>
    </div>
  );
}

/* 18. whack_a_bug ---------------------------------------------------- */

export function WhackABugView({ data, onPass, onWrong }: ChallengeViewProps<WhackABugChallenge>) {
  const [bugSpot, setBugSpot] = useState(() => randomInt(0, data.spots - 1));
  const [hits, setHits] = useState(0);
  const [wrongSpot, setWrongSpot] = useState<number | null>(null);
  const doneRef = useRef(false);

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-[#0b102c]/85 p-2.5">
        {Array.from({ length: data.spots }, (_, index) => {
          const hasBug = index === bugSpot;
          return (
            <button
              key={index}
              type="button"
              onClick={() => {
                if (doneRef.current) return;
                if (hasBug) {
                  sfx.click();
                  const next = hits + 1;
                  if (next >= data.hitsNeeded) {
                    doneRef.current = true;
                    onPass();
                    return;
                  }
                  setHits(next);
                  let nextSpot = bugSpot;
                  while (nextSpot === bugSpot) nextSpot = randomInt(0, data.spots - 1);
                  setBugSpot(nextSpot);
                } else {
                  setWrongSpot(index);
                  onWrong();
                  window.setTimeout(() => setWrongSpot((current) => (current === index ? null : current)), 320);
                }
              }}
              className={cn(
                'relative grid h-20 place-items-center rounded-2xl border-2 border-white/10 bg-white/[0.04] text-4xl transition active:scale-95 sm:h-24',
                hasBug && 'border-[#ff9a3d]/45 bg-[#ff7a1a]/10',
                wrongSpot === index && 'border-red-400/80 bg-red-500/20',
              )}
              aria-label={hasBug ? 'Đập côn trùng!' : `Ô trống ${index + 1}`}
            >
              {hasBug ? (
                <motion.span
                  key={hits}
                  initial={{ scale: 0.4, rotate: -25 }}
                  animate={{ scale: [1, 1.15, 1], rotate: [0, -10, 10, 0] }}
                  transition={{ duration: 0.45, repeat: Infinity }}
                  className="drop-shadow-[0_0_12px_rgba(255,122,26,0.55)]"
                  aria-hidden="true"
                >
                  {data.bug}
                </motion.span>
              ) : (
                <span className="text-2xl opacity-15" aria-hidden="true">
                  🕳️
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <ProgressDots total={data.hitsNeeded} current={hits} />
        <Badge variant="secondary" className="normal-case tracking-normal">
          Đã đập {hits}/{data.hitsNeeded} phát
        </Badge>
      </div>
    </div>
  );
}

/* 19. vault_dial ----------------------------------------------------- */

export function VaultDialView({ data, onPass }: ChallengeViewProps<VaultDialChallenge>) {
  const [value, setValue] = useState(data.start);
  const [plusOnLeft, setPlusOnLeft] = useState(true);
  const doneRef = useRef(false);

  const press = (delta: number) => {
    if (doneRef.current) return;
    sfx.click();
    const next = clamp(value + delta, data.min, data.max);
    setPlusOnLeft((current) => !current);
    if (next === data.target) {
      doneRef.current = true;
      setValue(next);
      onPass();
    } else {
      setValue(next);
    }
  };

  const plusButton = (
    <Button
      key="plus"
      type="button"
      variant="success"
      size="xl"
      onClick={() => press(data.step)}
      className="min-h-16 w-full text-lg"
    >
      ＋ CỘNG {data.step}
    </Button>
  );
  const minusButton = (
    <Button
      key="minus"
      type="button"
      variant="destructive"
      size="xl"
      onClick={() => press(-data.step)}
      className="min-h-16 w-full text-lg"
    >
      － TRỪ {data.step}
    </Button>
  );

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex items-center justify-center gap-4">
        <div className="rounded-2xl border border-[#ffd23f]/30 bg-[#ffd23f]/10 px-4 py-2 text-center">
          <p className="text-[10px] font-extrabold tracking-widest text-[#ffd23f] uppercase">Mục tiêu</p>
          <p className="font-arcade text-3xl leading-none font-extrabold tabular-nums text-[#ffe27a]">{data.target}</p>
        </div>
        <div className="grid size-28 place-items-center rounded-full border-4 border-[#39427c] bg-[#0b102c] shadow-[inset_0_4px_14px_rgba(0,0,0,0.6)]">
          <span className="font-arcade text-4xl font-extrabold tabular-nums text-foreground">{value}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">{plusOnLeft ? [plusButton, minusButton] : [minusButton, plusButton]}</div>
      <SubHint>Hai nút đổi chỗ sau MỖI lần bấm — nhìn kỹ rồi bấm nha!</SubHint>
    </div>
  );
}

/* 20. steady_tilt ---------------------------------------------------- */

export function SteadyTiltView({ data, onPass }: ChallengeViewProps<SteadyTiltChallenge>) {
  const [pos, setPos] = useState(0);
  const [progress, setProgress] = useState(0);
  const [pressed, setPressed] = useState<'left' | 'right' | null>(null);
  const leftRef = useRef(false);
  const rightRef = useRef(false);
  const posRef = useRef(0);
  const velRef = useRef(0);
  const accRef = useRef(0);
  const doneRef = useRef(false);
  const onPassRef = useRef(onPass);
  onPassRef.current = onPass;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const start = last;
    const step = (now: number) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!doneRef.current) {
        const t = (now - start) / 1000;
        // Gentle wind pushes the egg around; the player counters with left/right.
        const wind = Math.sin(t * 2.1) * 1.15 + Math.sin(t * 0.7 + 1.3) * 0.55 + 0.25;
        const input = (rightRef.current ? 1 : 0) - (leftRef.current ? 1 : 0);
        velRef.current += (wind + input * 5.4) * dt;
        velRef.current *= Math.exp(-2.1 * dt);
        posRef.current += velRef.current * dt;
        if (posRef.current > 1.12) {
          posRef.current = 1.12;
          velRef.current = -Math.abs(velRef.current) * 0.4;
        } else if (posRef.current < -1.12) {
          posRef.current = -1.12;
          velRef.current = Math.abs(velRef.current) * 0.4;
        }
        if (Math.abs(posRef.current) <= data.tolerance) {
          accRef.current += dt * 1000;
        } else {
          accRef.current = 0;
        }
        setPos(posRef.current);
        setProgress(Math.min(1, accRef.current / data.holdMs));
        if (accRef.current >= data.holdMs) {
          doneRef.current = true;
          onPassRef.current();
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [data.tolerance, data.holdMs]);

  const activeLeft = pressed === 'left' || leftRef.current;
  const activeRight = pressed === 'right' || rightRef.current;
  const inZone = Math.abs(pos) <= data.tolerance;

  const startHold = (side: 'left' | 'right', event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore.
    }
    if (side === 'left') leftRef.current = true;
    else rightRef.current = true;
    setPressed(side);
  };
  const endHold = (side: 'left' | 'right') => {
    if (side === 'left') leftRef.current = false;
    else rightRef.current = false;
    setPressed(null);
  };

  return (
    <div className="space-y-3">
      <Prompt>{data.prompt}</Prompt>
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0b102c]/85 px-4 pt-4 pb-5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold">
          <span className={cn(inZone ? 'text-emerald-300' : 'text-[#ffb347]')}>
            {inZone ? '✅ Đang giữ thăng bằng...' : '⚠️ Trứng sắp lăn ra ngoài!'}
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Wind className="size-3.5" /> Gió thổi liên tục
          </span>
        </div>
        {/* balance track */}
        <div className="relative h-32">
          <div className="absolute inset-x-0 bottom-8 h-20">
            <div
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 rounded-2xl border-x-2 border-emerald-300/40 bg-emerald-400/10"
              style={{ width: `${data.tolerance * 100}%` }}
            />
          </div>
          {/* seesaw beam */}
          <div
            className="absolute bottom-10 left-1/2 h-3 w-[78%] origin-center rounded-full bg-gradient-to-r from-[#ffb347] via-[#ffe27a] to-[#ff7a1a] shadow-[0_3px_0_rgba(0,0,0,0.35)]"
            style={{ transform: `translateX(-50%) rotate(${pos * 16}deg)` }}
          />
          <div
            className="absolute bottom-1 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[18px] border-b-[26px] border-x-transparent border-b-[#39427c]"
            aria-hidden="true"
          />
          <div
            className="absolute bottom-14 text-4xl transition-[left] duration-75"
            style={{ left: `calc(50% + ${pos * 34}%)`, transform: 'translateX(-50%)' }}
            aria-hidden="true"
          >
            🥚
          </div>
        </div>
        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#ffd23f] to-[#4ade80]"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant={activeLeft ? 'accent' : 'secondary'}
          size="xl"
          onPointerDown={(event) => startHold('left', event)}
          onPointerUp={() => endHold('left')}
          onPointerCancel={() => endHold('left')}
          onLostPointerCapture={() => endHold('left')}
          onContextMenu={(event) => event.preventDefault()}
          className="min-h-16 touch-none text-lg select-none"
        >
          <ArrowLeft className="size-6" /> TRÁI
        </Button>
        <Button
          type="button"
          variant={activeRight ? 'accent' : 'secondary'}
          size="xl"
          onPointerDown={(event) => startHold('right', event)}
          onPointerUp={() => endHold('right')}
          onPointerCancel={() => endHold('right')}
          onLostPointerCapture={() => endHold('right')}
          onContextMenu={(event) => event.preventDefault()}
          className="min-h-16 touch-none text-lg select-none"
        >
          PHẢI <ArrowRight className="size-6" />
        </Button>
      </div>
      <SubHint>
        Giữ trứng trong vùng xanh liên tục {(data.holdMs / 1000).toFixed(1)} giây — lăn ra ngoài là đếm lại từ đầu!
      </SubHint>
    </div>
  );
}
