'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Heart, Loader2, RotateCcw, Skull } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { ExplosionInfo, Player } from '@/lib/types';
import { cn } from '@/lib/utils';

const CONFETTI_COLORS = ['#ffd23f', '#ff7a1a', '#ff5722', '#f472b6', '#38bdf8', '#4ade80', '#ffffff'];

export function ConfettiBurst({ count = 26 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        id: index,
        left: Math.random() * 100,
        delay: Math.random() * 0.5,
        duration: 2.2 + Math.random() * 1.6,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        size: 7 + Math.random() * 8,
        rotate: Math.random() * 360,
        round: Math.random() > 0.55,
      })),
    [count],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden="true">
      {pieces.map((piece) => (
        <motion.span
          key={piece.id}
          initial={{ y: '-12vh', x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: '112vh', x: [0, piece.id % 2 === 0 ? 40 : -40, 0], rotate: piece.rotate + 540, opacity: [1, 1, 0.7] }}
          transition={{ duration: piece.duration, delay: piece.delay, repeat: Infinity, ease: 'linear' }}
          className="absolute top-0 block"
          style={{
            left: `${piece.left}%`,
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 1.7,
            backgroundColor: piece.color,
            borderRadius: piece.round ? '999px' : '2px',
          }}
        />
      ))}
    </div>
  );
}

interface ExplosionOverlayProps {
  explosion: ExplosionInfo;
  players: Player[];
  canContinue: boolean;
  isLocal: boolean;
  onContinue: () => void;
}

export function ExplosionOverlay({ explosion, players, canContinue, isLocal, onContinue }: ExplosionOverlayProps) {
  const aliveCount = players.filter((player) => player.alive && !player.spectator).length;
  const lastOne = aliveCount <= 1;
  const heartsLeft = Math.max(0, explosion.heartsLeft);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bom nổ"
      className="pretty-scroll fixed inset-0 z-50 overflow-y-auto bg-[#040614]/88 backdrop-blur-md"
    >
      <ConfettiBurst count={24} />
      <div className="flex min-h-full items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.78, opacity: 0, y: 24 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="relative z-20 w-full max-w-lg rounded-[2rem] border-2 border-[#ff7a1a]/55 bg-gradient-to-b from-[#32132e] via-[#181a40] to-[#0b102c] px-5 py-6 text-center shadow-[0_0_80px_rgba(255,87,34,0.35)] sm:px-7 sm:py-7"
        >
          {/* burst rays */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]">
            <div className="absolute top-1/2 left-1/2 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff5722]/20 blur-3xl" />
            <span className="absolute top-4 left-5 text-2xl animate-float">💥</span>
            <span className="absolute top-8 right-6 text-2xl animate-wiggle">🔥</span>
            <span className="absolute bottom-24 left-5 text-xl animate-float-slow">💫</span>
            <span className="absolute right-5 bottom-28 text-xl animate-float">😱</span>
          </div>

          <div className="relative">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#ff7a1a]/45 bg-[#ff7a1a]/15 px-3 py-1 text-[10.5px] font-extrabold tracking-[0.18em] text-[#ffbe7d] uppercase">
              Vòng {explosion.roundNumber} · Nổ rồi!
            </div>
            <h2 className="font-arcade mt-1 text-6xl leading-none font-extrabold text-[#ffd23f] text-glow-ember sm:text-7xl">
              BÙM!!!
            </h2>

            <div className="mt-3 flex flex-col items-center">
              <div className="relative grid size-24 place-items-center rounded-full border-4 border-[#ff7a1a]/70 bg-[#0b102c] text-5xl shadow-[0_0_34px_rgba(255,122,26,0.6)] sm:size-28 sm:text-6xl">
                <span aria-hidden="true">{explosion.holderAvatar}</span>
                <span className="absolute -top-2 -right-2 grid size-9 place-items-center rounded-full border-2 border-[#ffe98a] bg-[#ff5722] text-lg">
                  💥
                </span>
              </div>
              <p className="font-display mt-2.5 text-2xl leading-tight font-extrabold text-foreground sm:text-3xl">
                {explosion.holderName} đã ôm bom!
              </p>

              <div className="mt-2.5">
                {explosion.eliminated ? (
                  <Badge variant="destructive" className="gap-1.5 px-3 py-1.5 text-xs tracking-normal normal-case">
                    <Skull className="size-4" /> Hết tim rồi — bị loại khỏi cuộc chơi!
                  </Badge>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#ff8fa8]/35 bg-[#ff5a7a]/10 px-3.5 py-1.5 text-xs font-extrabold text-[#ffc2d0]">
                    <span>Mất 1 trái tim — còn lại:</span>
                    <span className="flex items-center gap-0.5">
                      {Array.from({ length: 3 }, (_, index) => (
                        <Heart
                          key={index}
                          className={cn(
                            'size-3.5',
                            index < heartsLeft ? 'fill-[#ff5a7a] text-[#ff5a7a]' : 'fill-transparent text-white/20',
                          )}
                        />
                      ))}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {explosion.punishment ? (
              <div className="relative mx-auto mt-4 max-w-sm -rotate-1 rounded-2xl border-2 border-dashed border-[#ffd23f]/65 bg-[#ffd23f]/[0.09] px-4 py-3.5 shadow-[0_8px_0_rgba(0,0,0,0.25)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold tracking-[0.18em] text-[#ffd23f] uppercase">
                    🎟️ Thẻ hình phạt
                  </span>
                  <span className="rounded-md border border-[#ffd23f]/45 bg-[#ffd23f]/10 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-[#ffe27a] uppercase">
                    Dành cho {explosion.holderName}
                  </span>
                </div>
                <div className="mt-2 flex items-start gap-2.5 text-left">
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {explosion.punishment.emoji}
                  </span>
                  <p className="font-display text-base leading-snug font-extrabold text-[#ffe27a] sm:text-lg">
                    {explosion.punishment.text}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.04] px-3 py-2.5 text-xs font-bold text-muted-foreground">
                Hình phạt đang tắt — phen này thoát nạn nhé 😏
              </p>
            )}

            <div className="mt-5">
              {canContinue ? (
                <Button
                  type="button"
                  variant="accent"
                  size="xl"
                  onClick={onContinue}
                  className="min-h-14 w-full text-lg"
                >
                  {lastOne ? (
                    <>
                      🏆 Xem nhà vô địch
                    </>
                  ) : (
                    <>
                      <RotateCcw className="size-5" /> Chơi tiếp!
                    </>
                  )}
                </Button>
              ) : (
                <div className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 text-sm font-extrabold text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Chờ chủ phòng bấm “Chơi tiếp”...
                </div>
              )}
              <p className="mt-2 text-[11px] font-semibold text-muted-foreground">
                {isLocal
                  ? lastOne
                    ? 'Chỉ còn một người trụ lại — bấm để xem ai vô địch!'
                    : 'Chuyền máy cho người kế tiếp và bấm “Chơi tiếp” nhé!'
                  : canContinue
                    ? lastOne
                      ? 'Chỉ còn một người sống sót — công bố nhà vô địch thôi!'
                      : 'Bấm để ván mới bắt đầu với người kế bên!'
                    : 'Chỉ chủ phòng mới bấm “Chơi tiếp” được thôi.'}
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
