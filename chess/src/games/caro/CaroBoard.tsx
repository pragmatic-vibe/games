'use client';

import { useMemo, useRef, useState } from 'react';
import { Hand, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { CARO_RULE_META } from '@/core/types';
import { cn } from '@/core/utils';
import {
  caroCoordLabel,
  caroMetadata,
  type CaroMove,
  type CaroState,
} from '@/games/caro/engine';

interface CaroBoardProps {
  state: CaroState;
  interactive: boolean;
  onMove: (move: CaroMove) => void;
}

const ZOOM_STEPS = [1, 1.25, 1.5, 1.75];

function isWinningCell(winningLine: CaroMove[] | null, row: number, col: number): boolean {
  if (!winningLine) return false;
  return winningLine.some((cell) => cell.row === row && cell.col === col);
}

export function CaroBoard({ state, interactive, onMove }: CaroBoardProps) {
  const [zoom, setZoom] = useState(1);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { size, board, lastMove, winningLine } = state;

  const cells = useMemo(() => {
    const list: Array<{ row: number; col: number; stone: number; index: number }> = [];
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        list.push({ row, col, stone: board[row * size + col], index: row * size + col });
      }
    }
    return list;
  }, [board, size]);

  const zoomOut = () => setZoom((z) => ZOOM_STEPS[Math.max(0, ZOOM_STEPS.indexOf(z) - 1)] ?? 1);
  const zoomIn = () => setZoom((z) => ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, ZOOM_STEPS.indexOf(z) + 1)] ?? 1);
  const resetZoom = () => {
    setZoom(1);
    scrollRef.current?.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="hidden items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground sm:inline-flex">
          <Hand className="size-3.5 text-primary" />
          {interactive ? 'Chạm ô trống để đặt quân' : 'Đang xem bàn cờ'}
        </span>
        <div
          className="ml-auto inline-flex items-center gap-0.5 rounded-full border border-[#e1d8c8] bg-white/70 p-1 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset]"
          role="group"
          aria-label="Thu phóng bàn cờ"
        >
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoom <= ZOOM_STEPS[0]}
            aria-label="Thu nhỏ bàn cờ"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition hover:bg-[#efe9dd] hover:text-foreground disabled:opacity-35"
          >
            <ZoomOut className="size-4" />
          </button>
          <span className="w-10 text-center text-[11px] font-bold tabular-nums text-foreground/80">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
            aria-label="Phóng to bàn cờ"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition hover:bg-[#efe9dd] hover:text-foreground disabled:opacity-35"
          >
            <ZoomIn className="size-4" />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            disabled={zoom === 1}
            aria-label="Đưa bàn cờ về kích thước vừa"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition hover:bg-[#efe9dd] hover:text-foreground disabled:opacity-35"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="relative rounded-[26px] border border-[#c9ab80] bg-gradient-to-br from-[#e9d6b6] to-[#c8a87b] p-2 shadow-[0_20px_44px_-24px_rgba(85,60,25,0.6)] sm:p-3">
        <div
          ref={scrollRef}
          className="nice-scroll relative aspect-square w-full overflow-auto overscroll-contain rounded-[18px] bg-[#d8bd93]/60 p-1"
          style={{ touchAction: 'pan-x pan-y' }}
        >
          <div
            className="caro-board rounded-[14px] p-1.5 shadow-[inset_0_2px_10px_rgba(92,64,25,0.22)] transition-[width] duration-200 sm:p-2"
            style={{ width: `${zoom * 100}%`, minWidth: '100%' }}
          >
            <div
              role="grid"
              aria-label={`Bàn Caro ${size}×${size}`}
              className="grid overflow-hidden rounded-[9px] border border-[#7f6240]/55"
              style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
            >
              {cells.map(({ row, col, stone, index }) => {
                const isLast = Boolean(lastMove && lastMove.row === row && lastMove.col === col);
                const winning = isWinningCell(winningLine, row, col);
                const empty = stone === 0;
                const canPlace = interactive && empty;
                const label = `${caroCoordLabel({ row, col })} ${
                  stone === 1 ? 'quân Đen' : stone === 2 ? 'quân Trắng' : 'ô trống'
                }`;
                return (
                  <button
                    key={index}
                    type="button"
                    role="gridcell"
                    aria-label={label}
                    disabled={!canPlace}
                    onClick={() => {
                      if (canPlace) onMove({ row, col });
                    }}
                    style={{
                      borderRight: col === size - 1 ? 'none' : '1px solid rgba(72, 54, 33, 0.28)',
                      borderBottom: row === size - 1 ? 'none' : '1px solid rgba(72, 54, 33, 0.28)',
                    }}
                    className={cn(
                      'group relative flex aspect-square items-center justify-center outline-none transition-colors duration-100 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70',
                      canPlace && 'cursor-pointer hover:bg-[#fff8e7]/30 active:bg-[#fff8e7]/45',
                      !canPlace && 'cursor-default',
                      winning && 'bg-[#f5c56b]/35',
                    )}
                  >
                    {/* Hover ghost stone (desktop pointer hint) */}
                    {canPlace && (
                      <span
                        className={cn(
                          'pointer-events-none absolute inset-[22%] rounded-full opacity-0 transition-opacity duration-100 group-hover:opacity-100',
                          state.moves.length % 2 === 0 ? 'bg-[#2c2a26]/18' : 'bg-white/45',
                        )}
                        aria-hidden="true"
                      />
                    )}

                    {stone !== 0 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'relative z-10 block size-[84%] rounded-full',
                          isLast && 'animate-piece-drop',
                          stone === 1
                            ? 'border border-black/45 bg-[radial-gradient(circle_at_32%_28%,#66635c_0%,#2c2b28_48%,#0c0c0b_100%)] shadow-[0_2px_3px_rgba(45,30,12,0.45),inset_0_1px_1px_rgba(255,255,255,0.25)]'
                            : 'border border-[#b3a892] bg-[radial-gradient(circle_at_32%_28%,#ffffff_0%,#f5f0e5_52%,#d5cbb8_100%)] shadow-[0_2px_3px_rgba(45,30,12,0.35),inset_0_1px_1px_rgba(255,255,255,0.95)]',
                          winning && 'ring-[3px] ring-[#c47a2c] ring-offset-2 ring-offset-[#ecd2a6]',
                        )}
                      >
                        <span className="absolute top-[20%] left-[24%] size-[18%] rounded-full bg-white/35 blur-[1px]" />
                      </span>
                    )}

                    {isLast && !winning && (
                      <span
                        className="pointer-events-none absolute top-1 right-1 z-20 size-1.5 rounded-full bg-[#c9853f] shadow-[0_0_0_2px_rgba(255,250,240,0.55)] sm:size-2"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {zoom > 1 && (
          <p className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
            <span className="rounded-full border border-[#e4dccf] bg-white/95 px-3 py-1.5 text-center text-[11px] font-semibold text-foreground shadow-[0_6px_18px_rgba(60,45,20,0.2)]">
              Kéo bàn cờ để xem các góc · bấm ↺ để thu về vừa
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

export function CaroInfo({ state }: { state: CaroState }) {
  const rule = CARO_RULE_META[state.rule];
  const last = state.lastMove;
  const lastLabel = last
    ? `${caroCoordLabel(last)} · ${state.moves[state.moves.length - 1]?.player === 'p1' ? caroMetadata.seats.p1.label : caroMetadata.seats.p2.label}`
    : '—';

  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Luật chơi</span>
        <Badge variant="amber" className="tracking-normal normal-case">
          {rule.label} · {rule.short}
        </Badge>
      </div>
      <p className="compact-on-short text-[12px] leading-relaxed text-muted-foreground">{rule.description}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#e7dfd2] bg-white/55 px-3 py-1.5">
          <p className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">Bàn cờ</p>
          <p className="mt-0.5 text-sm font-bold text-foreground">
            {state.size} × {state.size}
          </p>
        </div>
        <div className="rounded-xl border border-[#e7dfd2] bg-white/55 px-3 py-1.5">
          <p className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">Nước đã đi</p>
          <p className="mt-0.5 text-sm font-bold text-foreground tabular-nums">{state.moves.length}</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e7dfd2] bg-white/55 px-3 py-1.5 text-xs">
        <span className="font-semibold text-muted-foreground">Nước gần nhất</span>
        <span className="font-bold text-foreground">{lastLabel}</span>
      </div>
    </div>
  );
}

