'use client';

import { useEffect, useState } from 'react';
import { Clock, Copy, Crown, Flag, RotateCcw, Scissors, Sparkles, Trophy } from 'lucide-react';
import { toast } from 'sonner';

import { CowAvatar } from '@/components/cow-avatar';
import { Hint } from '@/components/hint';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import { buildResultCopyText } from '@/lib/results';
import type { RaceResults } from '@/lib/types';
import { cn, copyToClipboard, formatSeconds } from '@/lib/utils';

interface WinnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  results: RaceResults | null;
  canReplay: boolean;
  replayDisabledReason: string | null;
  canRemoveAndContinue: boolean;
  removeDisabledReason: string | null;
  onReplay: () => void;
  onRemoveAndContinue: () => void;
  /** Optional contextual helper line above the dialog footer. */
  footerNote?: string;
}

const MEDALS = ['🥇', '🥈', '🥉'];

const PODIUM_STYLES: Record<number, { card: string; medalBg: string; label: string; height: string }> = {
  1: {
    card: 'border-[#f0c65e] bg-gradient-to-b from-[#fff4c9] to-[#fffdf5] shadow-[0_5px_0_0_#e9c56f] sm:-mt-3',
    medalBg: 'bg-[#ffe08a] text-[#703f06]',
    label: 'Quán quân',
    height: 'sm:pb-5',
  },
  2: {
    card: 'border-[#d7dce6] bg-gradient-to-b from-[#f3f5fa] to-[#ffffff] shadow-[0_4px_0_0_#d9dee7]',
    medalBg: 'bg-[#e4e8f0] text-[#475569]',
    label: 'Á quân',
    height: 'sm:pb-3',
  },
  3: {
    card: 'border-[#ecc29d] bg-gradient-to-b from-[#ffeedf] to-[#fffdf8] shadow-[0_4px_0_0_#e2b78f]',
    medalBg: 'bg-[#f6d6ba] text-[#7c421a]',
    label: 'Quý quân',
    height: 'sm:pb-3',
  },
};

export function WinnerDialog({
  open,
  onOpenChange,
  results,
  canReplay,
  replayDisabledReason,
  canRemoveAndContinue,
  removeDisabledReason,
  onReplay,
  onRemoveAndContinue,
  footerNote,
}: WinnerDialogProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      return;
    }
    if (!results) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    const timers: number[] = [];
    void import('canvas-confetti').then(({ default: confetti }) => {
      if (cancelled) return;
      const colors = ['#ffd23f', '#ff7d9c', '#67c6ff', '#4fd17a', '#ff8b3d', '#ffffff'];
      const burst = (x: number, angle: number, count: number) => {
        confetti({
          particleCount: count,
          spread: 68,
          startVelocity: 48,
          angle,
          origin: { x, y: 0.62 },
          colors,
          scalar: 0.95,
          zIndex: 90,
          disableForReducedMotion: true,
        });
      };
      burst(0.1, 58, 65);
      burst(0.9, 122, 65);
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) {
            confetti({
              particleCount: 105,
              spread: 105,
              startVelocity: 36,
              origin: { x: 0.5, y: 0.32 },
              colors,
              scalar: 0.9,
              zIndex: 90,
              disableForReducedMotion: true,
            });
          }
        }, 240),
      );
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) burst(0.28, 75, 42);
          if (!cancelled) burst(0.72, 105, 42);
        }, 620),
      );
    });

    return () => {
      cancelled = true;
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [open, results]);

  if (!results) return null;

  const winner = results.winner;
  const top3 = results.standings.slice(0, 3);
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : [top3[1], top3[0]];
  const hasThird = top3.length >= 3;

  const handleCopy = async () => {
    const text = buildResultCopyText(results);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      toast.success('Đã sao chép kết quả! Dán vào Zalo / Messenger khoe cả quán nha 🎉');
      window.setTimeout(() => setCopied(false), 2600);
    } else {
      toast.error('Trình duyệt không cho sao chép tự động — bạn thử chọn rồi sao chép thủ công nhé!');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[92vh] max-w-2xl flex-col gap-0 border-[#f0d29a] p-0 sm:max-w-2xl"
        style={{ overflow: 'hidden' }}
        showCloseButton
      >
        <div className="pretty-scroll min-h-0 flex-1 overflow-y-auto">
          {/* Hero */}
          <div className="relative overflow-hidden border-b border-dashed border-[#ecd9b8] bg-gradient-to-br from-[#b8e7ff] via-[#fff3cd] to-[#ffd9a8] px-5 pt-8 pb-6 text-center sm:px-8">
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -top-24 -right-16 size-56 rounded-full bg-[#ffe27a]/60 blur-2xl" />
              <div className="absolute -bottom-20 -left-14 size-48 rounded-full bg-[#b8f0c0]/60 blur-2xl" />
              <span className="absolute top-5 left-6 text-2xl animate-soft-float">🎊</span>
              <span className="absolute top-9 right-10 text-xl animate-wiggle">🎉</span>
              <span className="absolute bottom-6 left-10 text-lg animate-soft-float" style={{ animationDelay: '0.7s' }}>
                ✨
              </span>
              <span className="absolute right-8 bottom-7 text-xl animate-wiggle" style={{ animationDelay: '0.4s' }}>
                🐮
              </span>
            </div>

            <div className="relative">
              <Badge variant="sun" className="mx-auto gap-1 border-[#d9a21e] bg-[#ffe58f] px-3 py-1 text-[11px] text-[#6b3d06]">
                <Flag className="size-3" /> Kết quả chung cuộc
              </Badge>
              <DialogTitle className="mt-2.5 text-3xl leading-tight font-extrabold text-brand-brown sm:text-4xl">
                Chúc mừng quán quân!
              </DialogTitle>
              <DialogDescription className="mx-auto mt-1.5 max-w-lg text-sm font-bold text-[#6d4b2d]">
                {results.mode === 'ranking'
                  ? 'Cả đàn bò đã về chuồng an toàn — bảng xếp hạng toàn bộ đã có kết quả!'
                  : 'ỤM BÒ cán đích đầu tiên! Rủ cả quán xem ai về nhất nha!'}
              </DialogDescription>

              <div className="mt-4 flex flex-col items-center justify-center gap-3 text-left sm:flex-row sm:gap-5">
                <div className="relative shrink-0 animate-pop-in">
                  <div className="grid size-28 place-items-center rounded-full border-4 border-white bg-gradient-to-b from-[#fffdf5] to-[#ffe9b8] shadow-[0_10px_28px_-10px_rgba(116,66,14,0.55)] sm:size-32">
                    <CowAvatar
                      look={winner.look}
                      index={winner.index}
                      name={winner.name}
                      seed={results.seed}
                      className="size-24 sm:size-28"
                    />
                  </div>
                  <span className="absolute -top-2 -right-1 grid size-10 place-items-center rounded-full border-2 border-white bg-[#ffd23f] text-[#7a4506] shadow-[0_4px_0_#d0a11b]">
                    <Trophy className="size-5" />
                  </span>
                </div>

                <div className="min-w-0 text-center sm:text-left">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#9c641c]">Quán quân ván này</p>
                  <p className="font-display break-words text-3xl leading-tight font-extrabold text-brand-brown sm:text-4xl">
                    {winner.name}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                    <Badge variant="green" className="gap-1 normal-case tracking-normal">
                      <Clock className="size-3" /> Về đích {formatSeconds(results.winnerTimeMs)}
                    </Badge>
                    {results.mode === 'ranking' && (
                      <Badge variant="sky" className="gap-1 normal-case tracking-normal">
                        <Flag className="size-3" /> Tổng {formatSeconds(results.totalTimeMs)}
                      </Badge>
                    )}
                    <Badge variant="orange" className="normal-case tracking-normal">
                      <Sparkles className="size-3" /> Mã may mắn #{results.seed}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-5 px-5 py-5 sm:px-7">
            {/* Podium */}
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-brand-brown">
                  <Trophy className="size-4 text-[#d97706]" />
                  Bục vinh quang
                </h3>
                <Badge variant="secondary" className="normal-case tracking-normal">
                  {results.mode === 'winner' ? 'Chế độ chọn 1 người thắng' : 'Xếp hạng toàn bộ'}
                </Badge>
              </div>
              <div className={cn('grid items-stretch gap-2.5 sm:gap-3', hasThird ? 'grid-cols-3' : 'grid-cols-2')}>
                {podiumOrder.map((standing) => {
                  if (!standing) return null;
                  const style = PODIUM_STYLES[standing.place] ?? PODIUM_STYLES[3];
                  return (
                    <div
                      key={standing.cowId}
                      className={cn(
                        'relative flex flex-col items-center rounded-2xl border-2 px-2 pt-3 pb-3 text-center transition-transform',
                        style.card,
                        style.height,
                        standing.place === 1 && 'z-10',
                      )}
                    >
                      <span
                        className={cn(
                          'absolute -top-3 grid size-8 place-items-center rounded-full border-2 border-white text-base shadow-[0_2px_0_rgba(74,46,26,0.12)]',
                          style.medalBg,
                        )}
                        aria-label={`Hạng ${standing.place}`}
                      >
                        {MEDALS[standing.place - 1] ?? standing.place}
                      </span>
                      <span className="mt-2 text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground">
                        {style.label}
                      </span>
                      <CowAvatar
                        look={standing.look}
                        index={standing.index}
                        name={standing.name}
                        seed={results.seed}
                        className={cn('mt-0.5 shrink-0', standing.place === 1 ? 'size-16 sm:size-20' : 'size-12 sm:size-16')}
                      />
                      <p
                        className={cn(
                          'mt-0.5 w-full truncate font-display font-extrabold leading-tight text-brand-brown',
                          standing.place === 1 ? 'text-base sm:text-lg' : 'text-sm',
                        )}
                        title={standing.name}
                      >
                        {standing.name}
                      </p>
                      <p className="mt-0.5 text-[11px] font-bold text-muted-foreground">
                        {standing.finishTimeMs !== null
                          ? formatSeconds(standing.finishTimeMs)
                          : results.mode === 'winner'
                            ? `${Math.max(1, Math.min(100, Math.round(standing.progress * 100)))}% đường đua`
                            : 'Chưa về đích'}
                      </p>
                      {standing.place === 1 && (
                        <Badge variant="sun" className="mt-1.5 gap-0.5 px-1.5 py-0.5 text-[9.5px]">
                          <Crown className="size-2.5" /> Vô địch
                        </Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Full ranking (ranking mode) */}
            {results.mode === 'ranking' && (
              <section className="rounded-2xl border-2 border-[#e9d7b8] bg-[#fffaf0] p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-brown">
                    <Flag className="size-4 text-[#2f7fe0]" /> Xếp hạng toàn bộ ({results.standings.length} chú bò)
                  </h3>
                  <span className="text-[11px] font-bold text-muted-foreground">
                    {results.finishedCount}/{results.standings.length} đã về đích
                  </span>
                </div>
                <ol className="pretty-scroll grid max-h-56 gap-1.5 overflow-y-auto pr-1">
                  {results.standings.map((standing) => (
                    <li
                      key={standing.cowId}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-xs',
                        standing.place === 1
                          ? 'border-[#f0cf8a] bg-[#fff5db] font-extrabold text-brand-brown'
                          : 'border-[#f0e4cf] bg-white/85 text-brand-brown-soft',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold',
                          standing.place === 1
                            ? 'bg-[#ffe08a] text-[#6b3b08]'
                            : 'bg-[#f4ead4] text-muted-foreground',
                        )}
                      >
                        {standing.place}
                      </span>
                      <CowAvatar
                        look={standing.look}
                        index={standing.index}
                        name={standing.name}
                        seed={results.seed}
                        className="size-7 shrink-0"
                      />
                      <span className="min-w-0 flex-1 truncate font-extrabold">{standing.name}</span>
                      <span className="shrink-0 text-[11px] font-bold text-muted-foreground">
                        {standing.finishTimeMs !== null ? formatSeconds(standing.finishTimeMs) : 'Chưa về đích'}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

          </div>
        </div>

        <DialogFooter className="flex shrink-0 flex-col gap-2 border-t border-dashed border-[#ecd9b8] bg-[#fffaf0] px-5 py-4 sm:flex-col sm:px-7">
          <div className="grid w-full gap-2 sm:grid-cols-2">
            {replayDisabledReason ? (
              <Hint content={replayDisabledReason} className="block w-full">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!canReplay}
                  onClick={onReplay}
                  className="h-11 w-full rounded-xl text-sm"
                >
                  <RotateCcw className="size-4" />
                  Đua lại
                </Button>
              </Hint>
            ) : (
              <Button
                type="button"
                variant="secondary"
                disabled={!canReplay}
                onClick={onReplay}
                className="h-11 w-full rounded-xl text-sm"
              >
                <RotateCcw className="size-4" />
                Đua lại
              </Button>
            )}

            {removeDisabledReason ? (
              <Hint content={removeDisabledReason} className="block w-full">
                <Button
                  type="button"
                  variant="default"
                  disabled={!canRemoveAndContinue}
                  onClick={onRemoveAndContinue}
                  className="h-11 w-full rounded-xl px-3 text-[13px]"
                >
                  <Scissors className="size-4" />
                  Loại quán quân & Đua tiếp
                </Button>
              </Hint>
            ) : (
              <Button
                type="button"
                variant="default"
                disabled={!canRemoveAndContinue}
                onClick={onRemoveAndContinue}
                className="h-11 w-full rounded-xl px-3 text-[13px]"
              >
                <Scissors className="size-4" />
                Loại quán quân & Đua tiếp
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleCopy}
            className="h-11 w-full rounded-xl border-2 border-[#e3c691] bg-white text-sm"
          >
            {copied ? <Sparkles className="size-4 text-[#2f9b50]" /> : <Copy className="size-4" />}
            {copied ? 'Đã sao chép ✓' : 'Copy kết quả'}
          </Button>

          <p className="text-center text-[11px] font-semibold text-muted-foreground">
            {footerNote ?? 'Đóng bảng này rồi bấm “Bắt đầu đua” để chơi ván mới — hoặc thêm bò mới vào danh sách nhé!'}
          </p>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
