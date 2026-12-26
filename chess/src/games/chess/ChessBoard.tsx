'use client';

import { useEffect, useMemo, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { ArrowUpDown, Sparkles } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { sfx } from '@/core/sound';
import { cn } from '@/core/utils';
import {
  PIECE_NAMES,
  PROMOTION_PIECES,
  chessEngine,
  materialAdvantage,
  pieceGlyph,
  sortCapturedPieces,
  type ChessMove,
  type ChessState,
  type PromotionPiece,
} from '@/games/chess/engine';

interface ChessBoardProps {
  state: ChessState;
  interactive: boolean;
  onMove: (move: ChessMove) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const;
const FILES_REVERSED = [...FILES].reverse();

interface PromotionChoice {
  from: Square;
  to: Square;
  options: ChessMove[];
}

function squareLabel(square: Square, piece: { color: 'w' | 'b'; type: PieceSymbol } | undefined): string {
  if (!piece) return `${square} trống`;
  return `${square} ${piece.color === 'w' ? 'Trắng' : 'Đen'} ${PIECE_NAMES[piece.type]}`;
}

export function ChessBoard({ state, interactive, onMove }: ChessBoardProps) {
  const [flipped, setFlipped] = useState(false);
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<PromotionChoice | null>(null);

  const chess = useMemo(() => new Chess(state.fen), [state.fen]);

  // Clear transient selection whenever the position changes (move, undo, rematch, switch).
  useEffect(() => {
    setSelected(null);
    setPromotion(null);
  }, [state.fen, interactive]);

  const legalMoves = useMemo(
    () => (interactive ? chessEngine.getLegalMoves(state, state.turn) : []),
    [interactive, state],
  );

  const destinations = useMemo(() => {
    const map = new Map<Square, ChessMove[]>();
    if (!selected) return map;
    for (const move of legalMoves) {
      if (move.from !== selected) continue;
      const list = map.get(move.to) ?? [];
      list.push(move);
      map.set(move.to, list);
    }
    return map;
  }, [legalMoves, selected]);

  const sideToMoveColor: 'w' | 'b' = state.turn === 'p1' ? 'w' : 'b';

  const checkedKingSquare = useMemo(() => {
    if (!state.inCheck) return null;
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === 'k' && cell.color === sideToMoveColor) return cell.square;
      }
    }
    return null;
  }, [chess, sideToMoveColor, state.inCheck]);

  const handleSquareClick = (square: Square) => {
    if (!interactive) return;
    if (promotion) return;

    const piece = chess.get(square);
    const targets = selected ? destinations.get(square) : undefined;

    if (selected && targets && targets.length > 0) {
      const promoMoves = targets.filter((move) => move.promotion);
      if (promoMoves.length > 0) {
        setPromotion({ from: selected, to: square, options: promoMoves });
        return;
      }
      onMove(targets[0]);
      setSelected(null);
      return;
    }

    if (piece && piece.color === sideToMoveColor) {
      if (selected === square) {
        setSelected(null);
      } else {
        sfx.unlock();
        sfx.click();
        setSelected(square);
      }
      return;
    }

    if (selected) setSelected(null);
  };

  const choosePromotion = (type: PromotionPiece) => {
    if (!promotion) return;
    const move = promotion.options.find((option) => option.promotion === type) ?? promotion.options[0];
    if (move) onMove(move);
    setPromotion(null);
    setSelected(null);
  };

  const viewFiles = flipped ? FILES_REVERSED : [...FILES];
  const viewRanks = flipped ? [...RANKS].reverse() : [...RANKS];

  return (
    <div className="w-full">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="hidden text-[11.5px] font-semibold text-muted-foreground sm:inline">
          {interactive ? 'Chạm quân để chọn · chạm ô đích để đi' : 'Đang xem bàn cờ'}
        </span>
        <button
          type="button"
          onClick={() => {
            setFlipped((value) => !value);
            sfx.click();
          }}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#e1d8c8] bg-white/70 px-3 py-1.5 text-[11px] font-bold text-foreground/75 transition hover:bg-white hover:text-foreground"
          aria-label="Lật bàn cờ"
          aria-pressed={flipped}
        >
          <ArrowUpDown className="size-3.5" />
          {flipped ? 'Nhìn từ phía Đen' : 'Nhìn từ phía Trắng'}
        </button>
      </div>

      <div className="rounded-[26px] border border-[#b99a6e] bg-gradient-to-br from-[#e7d6b8] to-[#c6a77c] p-2 shadow-[0_20px_44px_-24px_rgba(85,60,25,0.6)] sm:p-3">
        <div
          role="grid"
          aria-label="Bàn cờ vua"
          className="grid grid-cols-8 overflow-hidden rounded-[14px] border border-[#7c613f]/45 shadow-[inset_0_2px_8px_rgba(64,44,20,0.18)]"
        >
          {viewRanks.map((rank, rowIndex) =>
            viewFiles.map((file, colIndex) => {
              const square = `${file}${rank}` as Square;
              const piece = chess.get(square);
              const fileIdx = FILES.indexOf(file);
              const isLight = (fileIdx + rank) % 2 === 0;
              const isSelected = selected === square;
              const targets = destinations.get(square);
              const isDestination = Boolean(targets && targets.length > 0);
              const isCaptureTarget = Boolean(targets && targets.length > 0 && targets[0].captured);
              const isLastMove = Boolean(state.lastMove && (state.lastMove.from === square || state.lastMove.to === square));
              const isCheckedKing = checkedKingSquare === square;
              const showRank = colIndex === 0;
              const showFile = rowIndex === 7;
              const ownPiece = Boolean(piece && piece.color === sideToMoveColor);

              return (
                <button
                  key={square}
                  type="button"
                  role="gridcell"
                  aria-label={squareLabel(square, piece)}
                  aria-pressed={isSelected}
                  disabled={!interactive}
                  onClick={() => handleSquareClick(square)}
                  className={cn(
                    'group relative flex aspect-square items-center justify-center outline-none select-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/80',
                    isLight ? 'chess-light' : 'chess-dark',
                    interactive ? 'cursor-pointer' : 'cursor-default',
                    interactive && ownPiece && 'hover:brightness-[1.03]',
                  )}
                >
                  {/* Last move tint */}
                  {isLastMove && !isSelected && (
                    <span
                      className={cn(
                        'pointer-events-none absolute inset-0',
                        isLight ? 'bg-[#f0c95e]/45' : 'bg-[#f2c95b]/38',
                      )}
                      aria-hidden="true"
                    />
                  )}

                  {/* Selected square */}
                  {isSelected && (
                    <span className="pointer-events-none absolute inset-0 bg-[#f2c75a]/70" aria-hidden="true" />
                  )}

                  {/* King in check */}
                  {isCheckedKing && (
                    <span
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(194,66,52,0.9)_0%,rgba(194,66,52,0.45)_52%,transparent_78%)]"
                      aria-hidden="true"
                    />
                  )}

                  {/* Legal move hints */}
                  {isDestination && !isCaptureTarget && (
                    <span
                      className="pointer-events-none absolute z-10 size-[24%] rounded-full bg-[#224b3e]/45 shadow-[0_1px_2px_rgba(0,0,0,0.15)] transition-transform duration-150 group-hover:scale-125"
                      aria-hidden="true"
                    />
                  )}
                  {isDestination && isCaptureTarget && (
                    <span
                      className="pointer-events-none absolute inset-[4%] z-10 rounded-full border-[4px] border-[#224b3e]/50 transition-colors group-hover:border-[#224b3e]/70"
                      aria-hidden="true"
                    />
                  )}

                  {piece && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'chess-glyph relative z-20 text-[clamp(1.9rem,8vw,4.05rem)] leading-none',
                        piece.color === 'w' ? 'chess-piece-light' : 'chess-piece-dark',
                      )}
                    >
                      {pieceGlyph(piece.color, piece.type)}
                    </span>
                  )}

                  {/* Board coordinates */}
                  {showRank && (
                    <span
                      className={cn(
                        'pointer-events-none absolute top-0.5 left-1 z-10 text-[8.5px] font-bold sm:text-[10px]',
                        isLight ? 'text-[#6f5a3e]/80' : 'text-[#f7efdf]/80',
                      )}
                      aria-hidden="true"
                    >
                      {rank}
                    </span>
                  )}
                  {showFile && (
                    <span
                      className={cn(
                        'pointer-events-none absolute right-1 bottom-0.5 z-10 text-[8.5px] font-bold sm:text-[10px]',
                        isLight ? 'text-[#6f5a3e]/80' : 'text-[#f7efdf]/80',
                      )}
                      aria-hidden="true"
                    >
                      {file}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <Dialog
        open={Boolean(promotion)}
        onOpenChange={(open) => {
          if (!open) setPromotion(null);
        }}
      >
        <DialogContent className="max-w-sm sm:max-w-sm" showCloseButton={false}>
          <DialogHeader className="text-center sm:text-center">
            <div className="mx-auto mb-1 grid size-11 place-items-center rounded-2xl bg-brand-jade-soft text-primary">
              <Sparkles className="size-5" />
            </div>
            <DialogTitle>Phong cấp Tốt!</DialogTitle>
            <DialogDescription>Chọn quân mà Tốt của bạn sẽ trở thành.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-2 px-5 pt-2 pb-5">
            {PROMOTION_PIECES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => choosePromotion(type)}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#e2d9c8] bg-white/70 py-3 transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-white focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-0"
                aria-label={`Phong cấp thành ${PIECE_NAMES[type]}`}
              >
                <span
                  className={cn(
                    'chess-glyph text-5xl leading-none',
                    sideToMoveColor === 'w' ? 'chess-piece-light' : 'chess-piece-dark',
                  )}
                  aria-hidden="true"
                >
                  {pieceGlyph(sideToMoveColor, type)}
                </span>
                <span className="text-[11px] font-bold text-foreground/75">{PIECE_NAMES[type]}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ChessInfo({ state }: { state: ChessState }) {
  const whiteTrophies = sortCapturedPieces(state.capturedBy.p1);
  const blackTrophies = sortCapturedPieces(state.capturedBy.p2);
  const diff = materialAdvantage(state);
  const movePairs: Array<{ number: number; white: string; black?: string }> = [];
  for (let i = 0; i < state.history.length; i += 2) {
    movePairs.push({
      number: i / 2 + 1,
      white: state.history[i].san,
      black: state.history[i + 1]?.san,
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Quân đã bắt</span>
        {state.inCheck && (
          <Badge variant="clay" className="tracking-normal normal-case">
            Chiếu tướng!
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#e7dfd2] bg-white/55 px-2.5 py-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-foreground/75">♔ Trắng</span>
            {diff > 0 && (
              <span className="rounded-full bg-brand-jade-soft px-1.5 text-[10px] font-extrabold text-[#234a3d]">
                +{diff}
              </span>
            )}
          </div>
          <div className="mt-1 flex min-h-5 flex-wrap items-center gap-0.5">
            {whiteTrophies.length === 0 ? (
              <span className="text-[11px] font-medium text-muted-foreground">Chưa bắt được quân nào</span>
            ) : (
              whiteTrophies.map((piece, index) => (
                <span
                  key={`${piece}-${index}`}
                  className="chess-glyph chess-piece-dark text-[22px] leading-none"
                  aria-label={PIECE_NAMES[piece]}
                >
                  {pieceGlyph('b', piece)}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#e7dfd2] bg-white/55 px-2.5 py-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-bold text-foreground/75">♚ Đen</span>
            {diff < 0 && (
              <span className="rounded-full bg-brand-amber-soft px-1.5 text-[10px] font-extrabold text-[#7a4b1d]">
                +{-diff}
              </span>
            )}
          </div>
          <div className="mt-1 flex min-h-5 flex-wrap items-center gap-0.5">
            {blackTrophies.length === 0 ? (
              <span className="text-[11px] font-medium text-muted-foreground">Chưa bắt được quân nào</span>
            ) : (
              blackTrophies.map((piece, index) => (
                <span
                  key={`${piece}-${index}`}
                  className="chess-glyph chess-piece-light text-[22px] leading-none"
                  aria-label={PIECE_NAMES[piece]}
                >
                  {pieceGlyph('w', piece)}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-1 flex shrink-0 items-center justify-between gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Biên bản nước đi (SAN)</span>
          <span className="text-[11px] font-medium text-muted-foreground">
            {movePairs.length} nước
          </span>
        </div>
        {movePairs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#e2d9c8] bg-white/40 px-3 py-2.5 text-center text-[11.5px] font-medium text-muted-foreground">
            Chưa có nước đi nào — Trắng đi trước.
          </p>
        ) : (
          <ol className="nice-scroll grid max-h-36 min-h-0 grid-cols-2 content-start gap-x-3 gap-y-1 overflow-y-auto rounded-xl border border-[#e7dfd2] bg-white/50 px-3 py-2 text-xs font-semibold lg:max-h-none lg:flex-1">
            {movePairs.map((pair) => (
              <li key={pair.number} className="flex items-center gap-1.5 tabular-nums">
                <span className="w-5 shrink-0 text-right text-[10.5px] text-muted-foreground">{pair.number}.</span>
                <span className="text-foreground">{pair.white}</span>
                {pair.black && <span className="text-foreground/70">{pair.black}</span>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

