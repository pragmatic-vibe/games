import { Chess, type PieceSymbol, type Square } from 'chess.js';

import {
  isRecord,
  otherSlot,
  type GameEngine,
  type GameMetadata,
  type GameStatus,
  type PlayerSlot,
  type RoomConfig,
} from '@/core/types';

export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface ChessMove {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
  san?: string;
  captured?: PieceSymbol;
}

export interface ChessHistoryItem {
  san: string;
  from: Square;
  to: Square;
  color: PlayerSlot;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PromotionPiece;
}

export interface ChessState {
  fen: string;
  pgn: string;
  turn: PlayerSlot;
  inCheck: boolean;
  history: ChessHistoryItem[];
  /** Pieces captured BY each player (opponent's pieces). */
  capturedBy: Record<PlayerSlot, PieceSymbol[]>;
  lastMove: { from: Square; to: Square } | null;
}

interface ChessSerialized {
  fen: string;
  pgn: string;
}

export const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'Tốt',
  n: 'Mã',
  b: 'Tượng',
  r: 'Xe',
  q: 'Hậu',
  k: 'Vua',
};

export const PROMOTION_PIECES: PromotionPiece[] = ['q', 'r', 'b', 'n'];

const WHITE_GLYPHS: Record<PieceSymbol, string> = {
  k: '♔',
  q: '♕',
  r: '♖',
  b: '♗',
  n: '♘',
  p: '♙',
};
const BLACK_GLYPHS: Record<PieceSymbol, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

export function pieceGlyph(color: 'w' | 'b', type: PieceSymbol): string {
  return color === 'w' ? WHITE_GLYPHS[type] : BLACK_GLYPHS[type];
}

export function glyphForPiece(type: PieceSymbol, tone: 'dark' | 'light'): string {
  return pieceGlyph(tone === 'light' ? 'w' : 'b', type);
}

export const chessMetadata: GameMetadata = {
  id: 'chess',
  name: 'Cờ Vua',
  shortName: 'Cờ Vua',
  tagline: 'Cờ vua chuẩn quốc tế',
  description:
    'Đầy đủ luật cờ vua: nhập thành, bắt tốt qua đường, phong cấp, chiếu bí, hết nước đi và các trường hợp hòa.',
  seats: {
    p1: { label: 'Trắng', symbol: '♔', tone: 'light' },
    p2: { label: 'Đen', symbol: '♚', tone: 'dark' },
  },
  rules: [
    'Trắng (P1) đi trước. Chạm quân để chọn, chạm ô đích để đi.',
    'Hỗ trợ đầy đủ nhập thành, bắt tốt qua đường và phong cấp (chọn quân).',
    'Chiếu bí để thắng; hết nước đi, lặp thế 3 lần, luật 50 nước hoặc không đủ quân là hòa.',
  ],
  defaultTurnSeconds: 0,
};

function slotFromColor(color: 'w' | 'b'): PlayerSlot {
  return color === 'w' ? 'p1' : 'p2';
}

function stateFromChess(chess: Chess): ChessState {
  const verbose = chess.history({ verbose: true });
  const history: ChessHistoryItem[] = verbose.map((item) => ({
    san: item.san,
    from: item.from,
    to: item.to,
    color: slotFromColor(item.color),
    piece: item.piece,
    ...(item.captured ? { captured: item.captured } : {}),
    ...(item.promotion ? { promotion: item.promotion as PromotionPiece } : {}),
  }));

  const capturedBy: Record<PlayerSlot, PieceSymbol[]> = { p1: [], p2: [] };
  for (const item of history) {
    if (item.captured) capturedBy[item.color].push(item.captured);
  }

  const last = history.length > 0 ? history[history.length - 1] : null;
  return {
    fen: chess.fen(),
    pgn: chess.pgn(),
    turn: slotFromColor(chess.turn()),
    inCheck: chess.isCheck(),
    history,
    capturedBy,
    lastMove: last ? { from: last.from, to: last.to } : null,
  };
}

function loadChess(raw: { pgn?: unknown; fen?: unknown }): Chess | null {
  const pgn = typeof raw.pgn === 'string' ? raw.pgn.trim() : '';
  const fen = typeof raw.fen === 'string' ? raw.fen.trim() : '';
  if (pgn) {
    try {
      const chess = new Chess();
      chess.loadPgn(pgn, { strict: false });
      return chess;
    } catch {
      // fall through to FEN
    }
  }
  if (fen) {
    try {
      return new Chess(fen);
    } catch {
      return null;
    }
  }
  return null;
}

function chessFromState(state: ChessState): Chess | null {
  return loadChess({ pgn: state.pgn, fen: state.fen });
}

function isSquare(value: unknown): value is Square {
  return typeof value === 'string' && /^[a-h][1-8]$/.test(value);
}

function isPromotion(value: unknown): value is PromotionPiece {
  return value === 'q' || value === 'r' || value === 'b' || value === 'n';
}

export const chessEngine: GameEngine<ChessState, ChessMove> = {
  createInitialState(_config: RoomConfig): ChessState {
    return stateFromChess(new Chess());
  },

  getTurn(state: ChessState): PlayerSlot {
    return state.turn;
  },

  getLegalMoves(state: ChessState, player: PlayerSlot): ChessMove[] {
    if (player !== state.turn) return [];
    const chess = chessFromState(state);
    if (!chess) return [];
    if (
      chess.isCheckmate() ||
      chess.isStalemate() ||
      chess.isInsufficientMaterial() ||
      chess.isThreefoldRepetition() ||
      chess.isDrawByFiftyMoves() ||
      chess.isDraw()
    ) {
      return [];
    }
    const color = player === 'p1' ? 'w' : 'b';
    return chess
      .moves({ verbose: true })
      .filter((move) => move.color === color)
      .map((move) => ({
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion as PromotionPiece } : {}),
        san: move.san,
        ...(move.captured ? { captured: move.captured } : {}),
      }));
  },

  applyMove(state: ChessState, move: ChessMove, player: PlayerSlot): ChessState {
    if (player !== state.turn) throw new Error('Chưa đến lượt người chơi này.');
    if (!isRecord(move) || !isSquare(move.from) || !isSquare(move.to)) {
      throw new Error('Nước đi không hợp lệ.');
    }
    if (move.promotion !== undefined && !isPromotion(move.promotion)) {
      throw new Error('Quân phong cấp không hợp lệ.');
    }
    const chess = chessFromState(state);
    if (!chess) throw new Error('Không đọc được thế cờ.');
    try {
      chess.move({
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion } : {}),
      });
    } catch {
      throw new Error('Nước đi không hợp lệ.');
    }
    return stateFromChess(chess);
  },

  getStatus(state: ChessState): GameStatus {
    const chess = chessFromState(state);
    if (!chess) return { over: false, winner: null, reason: '', code: 'invalid' };
    const turn = slotFromColor(chess.turn());
    if (chess.isCheckmate()) {
      return { over: true, winner: otherSlot(turn), reason: 'Chiếu bí!', code: 'checkmate' };
    }
    if (chess.isStalemate()) {
      return { over: true, winner: 'draw', reason: 'Hết nước đi hợp lệ — hòa (stalemate)!', code: 'stalemate' };
    }
    if (chess.isInsufficientMaterial()) {
      return { over: true, winner: 'draw', reason: 'Không đủ quân để chiếu bí — hòa!', code: 'insufficient' };
    }
    if (chess.isThreefoldRepetition()) {
      return { over: true, winner: 'draw', reason: 'Thế cờ lặp lại 3 lần — hòa!', code: 'threefold' };
    }
    if (chess.isDrawByFiftyMoves()) {
      return { over: true, winner: 'draw', reason: 'Luật 50 nước — hòa!', code: 'fifty-moves' };
    }
    if (chess.isDraw()) {
      return { over: true, winner: 'draw', reason: 'Hòa cờ!', code: 'draw' };
    }
    return { over: false, winner: null, reason: '', code: 'playing' };
  },

  undo(state: ChessState): ChessState | null {
    if (state.history.length === 0) return null;
    const chess = chessFromState(state);
    if (!chess) return null;
    const undone = chess.undo();
    if (!undone) return null;
    return stateFromChess(chess);
  },

  rematch(_state: ChessState, _config: RoomConfig): ChessState {
    return stateFromChess(new Chess());
  },

  historyLength(state: ChessState): number {
    return state.history.length;
  },

  serialize(state: ChessState): unknown {
    const serialized: ChessSerialized = { fen: state.fen, pgn: state.pgn };
    return serialized;
  },

  deserialize(raw: unknown, _config: RoomConfig): ChessState | null {
    if (!isRecord(raw)) return null;
    if (typeof raw.fen !== 'string' && typeof raw.pgn !== 'string') return null;
    const chess = loadChess({ pgn: raw.pgn, fen: raw.fen });
    if (!chess) return null;
    return stateFromChess(chess);
  },
};

/** Positive = P1 (White) has captured more material value. */
export function materialAdvantage(state: ChessState): number {
  const score = (pieces: PieceSymbol[]) => pieces.reduce((total, piece) => total + PIECE_VALUE[piece], 0);
  return score(state.capturedBy.p1) - score(state.capturedBy.p2);
}

/** Group captured pieces by type for compact trophy display (e.g. [♙, ♙]). */
export function sortCapturedPieces(pieces: PieceSymbol[]): PieceSymbol[] {
  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p', 'k'];
  return [...pieces].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}
