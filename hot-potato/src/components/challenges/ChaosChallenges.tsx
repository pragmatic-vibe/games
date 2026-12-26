'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BatteryCharging, Heart, Zap } from 'lucide-react';

import { Prompt, ProgressDots, SubHint, choiceButtonClass, type ChallengeViewProps } from './shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RPS_META } from '@/lib/challenges';
import { sfx } from '@/lib/sound';
import type {
  AlarmSnoozeChallenge,
  ChargeBatteryChallenge,
  CleanMudChallenge,
  ForcedRpsChallenge,
  RpsMove,
  TargetPassChallenge,
} from '@/lib/types';
import { cn } from '@/lib/utils';

const RPS_MOVES: RpsMove[] = ['rock', 'paper', 'scissors'];

/* 31. forced_rps ----------------------------------------------------- */

export function ForcedRpsView({ data, onPass, onWrong }: ChallengeViewProps<ForcedRpsChallenge>) {
  const [wrongMove, setWrongMove] = useState<RpsMove | null>(null);
  const wantsWin = data.rule === 'win';

  return (
    <div className="space-y-4">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="flex items-center gap-2.5 rounded-2xl border-2 border-white/10 bg-[#0b102c]/85 px-4 py-3">
          <span className="text-4xl leading-none" aria-hidden="true">
            🤖
          </span>
          <div>
            <p className="text-[10px] font-extrabold tracking-widest text-muted-foreground uppercase">Bot ra</p>
            <p className="font-display text-xl leading-none font-extrabold text-foreground">
              {RPS_META[data.botMove].emoji} {RPS_META[data.botMove].label}
            </p>
          </div>
        </div>
        <Badge variant={wantsWin ? 'mint' : 'ember'} className="px-3 py-1.5 text-xs tracking-normal normal-case">
          {wantsWin ? '⚔️ Chọn chiêu THẮNG bot' : '🙃 Chọn chiêu THUA bot'}
        </Badge>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {RPS_MOVES.map((move) => (
          <button
            key={move}
            type="button"
            onClick={() => {
              if (move === data.correctMove) {
                onPass();
              } else {
                setWrongMove(move);
                onWrong();
                window.setTimeout(() => setWrongMove((current) => (current === move ? null : current)), 360);
              }
            }}
            className={cn(
              'flex h-20 min-h-12 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-white/12 bg-white/[0.06] text-sm font-extrabold text-foreground transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-95',
              wrongMove === move && 'border-red-400/80 bg-red-500/20',
            )}
          >
            <span className="text-3xl leading-none" aria-hidden="true">
              {RPS_META[move].emoji}
            </span>
            {RPS_META[move].label}
          </button>
        ))}
      </div>
      <SubHint>Đọc kỹ yêu cầu nha — lần này có thể là THẮNG, lần sau lại là THUA đó!</SubHint>
    </div>
  );
}

/* 32. alarm_snooze --------------------------------------------------- */

export function AlarmSnoozeView({ data, onPass, onWrong }: ChallengeViewProps<AlarmSnoozeChallenge>) {
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const doneRef = useRef(false);

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      <div className="rounded-3xl border-2 border-[#ff9a3d]/30 bg-[#180f24]/85 px-3 py-4">
        <motion.div
          animate={{ rotate: [-2.5, 2.5, -2.5], x: [-2, 2, -2] }}
          transition={{ duration: 0.16, repeat: Infinity }}
          className="mx-auto flex w-fit flex-col items-center"
        >
          <span className="text-5xl leading-none" aria-hidden="true">
            ⏰
          </span>
          <span className="font-arcade mt-1 text-4xl leading-none font-extrabold tabular-nums text-[#ff5722] text-glow-ember">
            {data.timeLabel}
          </span>
          <span className="mt-1 text-[10px] font-extrabold tracking-[0.2em] text-muted-foreground uppercase">
            BEEP! BEEP! BEEP!
          </span>
        </motion.div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-[#0b102c]/70 px-3 py-4">
        {data.buttons.map((button) =>
          button.small ? (
            <button
              key={button.id}
              type="button"
              onClick={() => {
                if (doneRef.current) return;
                if (button.id === data.targetId) {
                  doneRef.current = true;
                  onPass();
                } else {
                  setWrongId(button.id);
                  setAttempts((value) => value + 1);
                  onWrong();
                  window.setTimeout(() => setWrongId((current) => (current === button.id ? null : current)), 320);
                }
              }}
              style={{ transform: `rotate(${button.rotate}deg)` }}
              className={cn(
                'rounded-lg border border-white/15 bg-white/[0.07] px-2 py-1 text-[10.5px] font-bold text-muted-foreground/85 transition hover:border-[#ff9a3d]/50 hover:text-foreground active:scale-95',
                wrongId === button.id && 'border-red-400/80 bg-red-500/20 text-red-100',
              )}
            >
              {button.emoji} {button.label}
            </button>
          ) : (
            <button
              key={button.id}
              type="button"
              onClick={() => {
                setWrongId(button.id);
                setAttempts((value) => value + 1);
                onWrong();
                window.setTimeout(() => setWrongId((current) => (current === button.id ? null : current)), 320);
              }}
              className={cn(
                'flex h-13 min-h-12 items-center gap-1.5 rounded-2xl border-2 border-white/12 bg-white/[0.06] px-3.5 text-xs font-extrabold text-foreground transition hover:border-[#ff9a3d]/50 hover:bg-[#ff7a1a]/10 active:scale-95 sm:text-sm',
                wrongId === button.id && 'border-red-400/80 bg-red-500/20',
              )}
            >
              <span aria-hidden="true">{button.emoji}</span>
              {button.label}
            </button>
          ),
        )}
      </div>
      <SubHint>
        {attempts > 0
          ? `Chuông vẫn kêu inh ỏi! Bấm nhầm ${attempts} lần rồi — tìm nút “Tắt hẳn” bé xíu đi!`
          : 'Có một nút “Tắt hẳn” bé xíu trốn trong đám nút to đó!'}
      </SubHint>
    </div>
  );
}

/* 33. charge_battery ------------------------------------------------- */

export function ChargeBatteryView({ data, onPass, onWrong }: ChallengeViewProps<ChargeBatteryChallenge>) {
  const [percent, setPercent] = useState(data.startPct);
  const [nextSide, setNextSide] = useState<'left' | 'right'>(data.startSide);
  const [wrongSide, setWrongSide] = useState<'left' | 'right' | null>(null);
  const doneRef = useRef(false);

  const handleSide = (side: 'left' | 'right') => {
    if (doneRef.current) return;
    if (side !== nextSide) {
      setPercent(data.startPct);
      setNextSide(data.startSide);
      setWrongSide(side);
      onWrong();
      window.setTimeout(() => setWrongSide((current) => (current === side ? null : current)), 360);
      return;
    }
    sfx.click();
    const nextPercent = Math.min(data.endPct, percent + data.stepPct);
    if (nextPercent >= data.endPct) {
      doneRef.current = true;
      setPercent(data.endPct);
      onPass();
      return;
    }
    setPercent(nextPercent);
    setNextSide(side === 'left' ? 'right' : 'left');
  };

  const batteryColor =
    percent < 25 ? 'from-red-500 to-red-400' : percent < 55 ? 'from-orange-500 to-amber-400' : percent < 85 ? 'from-amber-400 to-yellow-300' : 'from-emerald-400 to-lime-300';

  return (
    <div className="space-y-4">
      <Prompt>{data.prompt}</Prompt>
      <div className="flex flex-col items-center gap-2.5 rounded-3xl border border-white/10 bg-[#0b102c]/85 px-4 py-5">
        <div className="relative flex h-20 w-52 items-center rounded-2xl border-3 border-white/35 bg-black/40 p-1.5">
          <div
            className={cn('h-full rounded-xl bg-gradient-to-r transition-all duration-200', batteryColor)}
            style={{ width: `${percent}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center gap-1.5 text-xl font-extrabold text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]">
            <BatteryCharging className="size-5" />
            <span className="tabular-nums">{percent}%</span>
          </div>
          <span className="absolute top-1/2 -right-2.5 h-8 w-2.5 -translate-y-1/2 rounded-r-md bg-white/35" />
        </div>
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-muted-foreground">
          <Zap className="size-3.5 text-[#ffd23f]" /> Bấm xen kẽ hai bên — sai bên là tụt về 1% đó!
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="secondary"
          size="xl"
          onClick={() => handleSide('left')}
          className={cn(
            'min-h-16 text-lg',
            wrongSide === 'left' && 'border-red-400/70 bg-red-500/25 text-red-100',
          )}
        >
          ◀ {data.leftLabel}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="xl"
          onClick={() => handleSide('right')}
          className={cn(
            'min-h-16 text-lg',
            wrongSide === 'right' && 'border-red-400/70 bg-red-500/25 text-red-100',
          )}
        >
          {data.rightLabel} ▶
        </Button>
      </div>
      <ProgressDots
        total={Math.ceil((data.endPct - data.startPct) / data.stepPct)}
        current={Math.floor((percent - data.startPct) / data.stepPct)}
      />
    </div>
  );
}

/* 34. target_pass ---------------------------------------------------- */

export function TargetPassView({ data, players, holderId, onPass }: ChallengeViewProps<TargetPassChallenge>) {
  const targets = players.filter((player) => player.alive && !player.spectator && player.id !== holderId);

  return (
    <div className="space-y-3.5">
      <Prompt>{data.prompt}</Prompt>
      {targets.length === 0 ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={() => onPass()}
            className="min-h-13 px-8 text-base"
          >
            🚀 Chuyền cho người kế tiếp!
          </Button>
        </div>
      ) : (
        <div className="grid max-h-64 grid-cols-2 gap-2.5 overflow-y-auto pr-1 pretty-scroll sm:grid-cols-3">
          {targets.map((player) => (
            <button
              key={player.id}
              type="button"
              onClick={() => onPass({ targetId: player.id })}
              className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-white/12 bg-white/[0.06] px-2.5 py-2.5 transition hover:-translate-y-0.5 hover:border-[#ff9a3d]/65 hover:bg-[#ff7a1a]/12 active:translate-y-0 active:scale-95"
            >
              <span className="flex items-center gap-2">
                <span className="text-3xl leading-none" aria-hidden="true">
                  {player.avatar}
                </span>
                <span className="max-w-24 truncate text-sm font-extrabold text-foreground">{player.name}</span>
              </span>
              <span className="flex items-center gap-0.5 text-[10px] font-extrabold text-[#ff8fa8]">
                {Array.from({ length: Math.max(0, player.hearts) }, (_, index) => (
                  <Heart key={index} className="size-3 fill-current" />
                ))}
              </span>
            </button>
          ))}
        </div>
      )}
      <SubHint>Chọn ai đó thật “may mắn” — quả bom sẽ bay thẳng tới người đó!</SubHint>
    </div>
  );
}

/* 35. clean_mud ------------------------------------------------------ */

export function CleanMudView({ data, onPass }: ChallengeViewProps<CleanMudChallenge>) {
  const [cleaned, setCleaned] = useState<string[]>([]);
  const allClean = cleaned.length >= data.blobs.length;
  const remaining = data.blobs.length - cleaned.length;

  return (
    <div className="space-y-3">
      <Prompt>{data.prompt}</Prompt>
      <div className="relative h-64 overflow-hidden rounded-3xl border-2 border-white/10 bg-[linear-gradient(160deg,#1b2250_0%,#0b102c_60%,#1a1330_100%)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(255,122,26,0.16),transparent_65%)]" />
        {data.blobs
          .filter((blob) => !cleaned.includes(blob.id))
          .map((blob) => (
            <motion.button
              key={blob.id}
              type="button"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: [1, 1.04, 1], opacity: 1, rotate: blob.rotate }}
              transition={{ scale: { duration: 1.6, repeat: Infinity }, opacity: { duration: 0.25 } }}
              whileTap={{ scale: 0.7 }}
              onClick={() => {
                sfx.click();
                setCleaned((current) => (current.includes(blob.id) ? current : [...current, blob.id]));
              }}
              aria-label="Lau vết bùn"
              className="absolute z-10 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[45%_55%_60%_40%/50%_45%_55%_50%] border-4 border-[#2a1708]/70 bg-gradient-to-br from-[#8a5626] via-[#5c3717] to-[#2f1b0a] shadow-[0_10px_20px_rgba(0,0,0,0.45)] transition hover:brightness-110"
              style={{ left: `${blob.x}%`, top: `${blob.y}%`, width: blob.size, height: blob.size * 0.86 }}
            >
              <span className="text-3xl opacity-90 pointer-events-none" aria-hidden="true">
                {blob.emoji}
              </span>
            </motion.button>
          ))}

        {allClean ? (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2">
            <span className="text-4xl animate-pop" aria-hidden="true">
              ✨
            </span>
            <Button
              type="button"
              variant="accent"
              size="lg"
              onClick={() => onPass()}
              className="animate-pop min-h-13 px-8 text-lg"
            >
              🚀 {data.revealLabel}
            </Button>
          </div>
        ) : (
          <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] font-extrabold text-muted-foreground">
            Còn {remaining} vết bùn cần lau sạch...
          </div>
        )}
      </div>
      <SubHint>Chạm vào từng vết bùn để lau sạch — xong hết thì nút “Đẩy bom!” sẽ hiện ra!</SubHint>
    </div>
  );
}
