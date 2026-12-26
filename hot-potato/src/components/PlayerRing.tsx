'use client';

import { useEffect, useState } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import { Crown, Heart } from 'lucide-react';

import { START_HEARTS, type Player } from '@/lib/types';
import { cn } from '@/lib/utils';

interface PlayerRingProps {
  players: Player[];
  holderId: string | null;
  clientId: string | null;
  winnerId?: string | null;
}

export function PlayerRing({ players, holderId, clientId, winnerId = null }: PlayerRingProps) {
  const ringPlayers = players.filter((player) => !player.spectator);
  const count = Math.max(1, ringPlayers.length);
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setWide(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Compact circular ring on phones, wide arena oval around the card on desktop.
  const radiusX = wide ? 45 : 40;
  const radiusY = wide ? 42 : 33;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[290px] select-none lg:absolute lg:inset-0 lg:m-0 lg:aspect-auto lg:h-full lg:w-full lg:max-w-none">
      {/* decorative arena track (ellipse around the stage on desktop) */}
      <div className="pointer-events-none absolute inset-[6%] rounded-[50%] border-2 border-dashed border-white/10 lg:inset-x-[3%] lg:inset-y-[6%]" />
      <div className="pointer-events-none absolute inset-[18%] rounded-[50%] border border-white/[0.06] lg:inset-x-[16%] lg:inset-y-[18%]" />
      <div className="pointer-events-none absolute inset-[42%] rounded-full bg-[#ff5722]/10 blur-2xl" />

      <LayoutGroup>
        {ringPlayers.map((player, index) => {
          const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
          const x = 50 + radiusX * Math.cos(angle);
          const y = 50 + radiusY * Math.sin(angle);
          const isHolder = player.id === holderId && player.alive;
          const isSelf = clientId !== null && player.id === clientId;
          const isWinner = winnerId !== null && player.id === winnerId;
          const dead = !player.alive;

          return (
            <div
              key={player.id}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <div className="relative">
                <motion.div
                  animate={
                    isHolder
                      ? { scale: [1, 1.06, 1] }
                      : { scale: 1 }
                  }
                  transition={isHolder ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
                  className={cn(
                    'relative grid size-12 place-items-center rounded-full border-2 text-2xl shadow-[0_5px_14px_rgba(0,0,0,0.45)] transition-colors sm:size-13',
                    dead
                      ? 'border-white/10 bg-[#0d1230] opacity-45 grayscale'
                      : isWinner
                        ? 'border-[#ffd23f] bg-gradient-to-b from-[#3a2d10] to-[#1b1640] shadow-gold'
                        : isHolder
                          ? 'border-[#ff9a3d] bg-gradient-to-b from-[#3d1b14] to-[#1c1238] shadow-[0_0_26px_rgba(255,122,26,0.75)]'
                          : 'border-white/15 bg-[#141a3c]',
                    isSelf && !dead && 'ring-2 ring-white/60 ring-offset-2 ring-offset-[#0b0f28]',
                  )}
                >
                  <span aria-hidden="true">{player.avatar}</span>
                  {dead && (
                    <span className="absolute -right-1 -bottom-1 text-sm" aria-hidden="true">
                      💀
                    </span>
                  )}
                  {player.isHost && (
                    <span
                      className="absolute -top-2 -left-1.5 grid size-5 place-items-center rounded-full border border-[#ffd23f]/50 bg-[#2a1e06] text-[10px]"
                      title="Chủ phòng"
                    >
                      <Crown className="size-3 text-[#ffd23f]" />
                    </span>
                  )}
                  {isWinner && (
                    <span className="absolute -top-3 -right-2 text-lg animate-wiggle" aria-hidden="true">
                      👑
                    </span>
                  )}
                  {isHolder && (
                    <motion.span
                      layoutId="bomb-holder"
                      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                      className="absolute -top-3 -right-2.5 z-10 grid size-7 place-items-center rounded-full border-2 border-[#ffe98a] bg-gradient-to-b from-[#ff9a3d] to-[#e03d10] text-sm shadow-[0_0_16px_rgba(255,122,26,0.9)] lg:size-8 lg:text-base"
                      aria-label="Đang giữ bom"
                    >
                      💣
                    </motion.span>
                  )}
                </motion.div>
              </div>

              <div className="flex max-w-[86px] flex-col items-center lg:max-w-[100px]">
                <span
                  className={cn(
                    'max-w-full truncate rounded-full border px-2 py-0.5 text-[10px] leading-tight font-extrabold lg:text-[11px]',
                    isHolder
                      ? 'border-[#ff9a3d]/50 bg-[#2a141c]/95 text-[#ffd9b0]'
                      : 'border-white/10 bg-[#0b102c]/90 text-foreground/90',
                    dead && 'text-muted-foreground opacity-70',
                  )}
                >
                  {player.name}
                  {isSelf && <span className="ml-1 text-[8.5px] text-[#ffd23f]">(Bạn)</span>}
                </span>
                {!dead ? (
                  <span className="mt-0.5 flex items-center gap-0.5" aria-label={`${player.hearts} trái tim`}>
                    {Array.from({ length: START_HEARTS }, (_, heartIndex) => (
                      <Heart
                        key={heartIndex}
                        className={cn(
                          'size-2.5 transition',
                          heartIndex < player.hearts
                            ? 'fill-[#ff5a7a] text-[#ff5a7a]'
                            : 'fill-transparent text-white/20',
                        )}
                      />
                    ))}
                  </span>
                ) : (
                  <span className="mt-0.5 text-[9px] font-extrabold tracking-wider text-muted-foreground/70 uppercase">
                    Đã out
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </LayoutGroup>
    </div>
  );
}
