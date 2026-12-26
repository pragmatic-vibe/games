'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Home, Loader2, RotateCcw, Trophy } from 'lucide-react';

import { ConfettiBurst } from '@/components/ExplosionOverlay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Player } from '@/lib/types';

interface GameOverOverlayProps {
  winner: Player | null;
  canControl: boolean;
  isLocal: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function GameOverOverlay({ winner, canControl, isLocal, onPlayAgain, onBackToLobby }: GameOverOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nhà vô địch"
      className="pretty-scroll fixed inset-0 z-50 overflow-y-auto bg-[#040614]/88 backdrop-blur-md"
    >
      <ConfettiBurst count={34} />
      <div className="flex min-h-full items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 22 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 19 }}
          className="relative z-20 w-full max-w-lg rounded-[2rem] border-2 border-[#ffd23f]/55 bg-gradient-to-b from-[#2c2246] via-[#181a40] to-[#0b102c] px-5 py-7 text-center shadow-[0_0_90px_rgba(255,210,63,0.28)] sm:px-8"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2rem]">
            <div className="absolute top-8 left-1/2 size-64 -translate-x-1/2 rounded-full bg-[#ffd23f]/15 blur-3xl" />
            <span className="absolute top-6 left-6 text-2xl animate-float">🎉</span>
            <span className="absolute top-10 right-7 text-2xl animate-wiggle">🎊</span>
            <span className="absolute bottom-24 left-7 text-xl animate-float-slow">✨</span>
            <span className="absolute right-6 bottom-28 text-xl animate-float">🏆</span>
          </div>

          <div className="relative">
            <Badge variant="gold" className="mx-auto gap-1.5 px-3 py-1.5 text-xs tracking-normal normal-case">
              <Trophy className="size-4" /> {isLocal ? 'Ván đấu kết thúc' : 'Cả phòng đã có kết quả'}
            </Badge>
            <h2 className="font-arcade mt-2 text-4xl leading-none font-extrabold text-[#ffd23f] text-glow-gold sm:text-5xl">
              NHÀ VÔ ĐỊCH
            </h2>

            {winner ? (
              <>
                <div className="relative mx-auto mt-5 w-fit">
                  <div className="grid size-32 place-items-center rounded-full border-4 border-[#ffd23f] bg-gradient-to-b from-[#3a2d10] to-[#161a40] text-6xl shadow-[0_0_45px_rgba(255,210,63,0.55)] sm:size-36 sm:text-7xl">
                    <span aria-hidden="true">{winner.avatar}</span>
                  </div>
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-4xl animate-wiggle" aria-hidden="true">
                    👑
                  </span>
                  <span className="absolute -right-2 -bottom-1 grid size-10 place-items-center rounded-full border-2 border-white/70 bg-gradient-to-b from-[#ffe066] to-[#ffb81f] text-[#3a2200] shadow-gold">
                    <Trophy className="size-5" />
                  </span>
                </div>
                <p className="font-display mt-4 text-3xl leading-tight font-extrabold break-words text-foreground sm:text-4xl">
                  {winner.name}
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm font-bold text-muted-foreground">
                  Trụ vững qua mọi vụ nổ, giữ trọn trái tim để trở thành người sống sót cuối cùng! 🎉
                </p>
                <div className="mt-3 flex justify-center">
                  <Badge variant="mint" className="px-3 py-1 tracking-normal normal-case">
                    Còn nguyên {winner.hearts} ❤️
                  </Badge>
                </div>
              </>
            ) : (
              <p className="font-display mt-6 text-2xl font-extrabold text-foreground">
                Cả phòng cùng… nổ tung! Không ai sống sót 😂
              </p>
            )}

            <div className="mt-6 space-y-2.5">
              {canControl ? (
                <>
                  <Button type="button" variant="accent" size="xl" onClick={onPlayAgain} className="min-h-14 w-full text-lg">
                    <RotateCcw className="size-5" /> Chơi ván mới!
                  </Button>
                  <Button type="button" variant="outline" size="lg" onClick={onBackToLobby} className="min-h-12 w-full">
                    {isLocal ? '👥 Đổi người chơi / luật chơi' : <><Home className="size-4" /> Về phòng chờ</>}
                  </Button>
                </>
              ) : (
                <div className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 text-sm font-extrabold text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Chờ chủ phòng bắt đầu ván mới...
                </div>
              )}
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                ← Về trang chủ
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
