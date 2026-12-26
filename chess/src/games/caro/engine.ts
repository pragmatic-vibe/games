import {
  isCaroRule,
  isCaroSize,
  isRecord,
  type CaroRule,
  type CaroSize,
  type GameEngine,
  type GameMetadata,
  type GameStatus,
  type PlayerSlot,
  type RoomConfig,
} from '@/core/types';

export interface CaroMove {
  row: number;
  col: number;
}

export interface CaroMoveRecord extends CaroMove {
  player: PlayerSlot;
}

export interface CaroState {
  size: CaroSize;
  rule: CaroRule;
  /** Row-major flat board: 0 empty, 1 = p1 (Đen), 2 = p2 (Trắng). */
  board: number[];
  moves: CaroMoveRecord[];
  lastMove: CaroMove | null;
  winningLine: CaroMove[] | null;
}

interface CaroSerialized {
  size: CaroSize;
  rule: CaroRule;
  moves: CaroMove[];
}

export const caroMetadata: GameMetadata = {
  id: 'caro',
  name: 'Caro',
  shortName: 'Caro',
  tagline: 'Gomoku — nối 5 quân',
  description: 'Nối 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo. Luật Freestyle hoặc Chặn 2 đầu kiểu Caro Việt.',
  seats: {
    p1: { label: 'Đen', symbol: '●', tone: 'dark' },
    p2: { label: 'Trắng', symbol: '○', tone: 'light' },
  },
  rules: [
    'Đen (P1) đi trước, hai bên lần lượt đặt quân vào ô trống.',
    'Freestyle: 5 quân trở lên liên tiếp là thắng.',
    'Chặn 2 đầu: đúng 5 quân liên tiếp và phải hở ít nhất một đầu.',
  ],
  defaultTurnSeconds: 0,
};

const STONE = { p1: 1, p2: 2 } as const;

function idx(size: number, row: number, col: number): number {
  return row * size + col;
}

function inBounds(size: number, row: number, col: number): boolean {
  return row >= 0 && row < size && col >= 0 && col < size;
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function playerFromStone(stone: number): PlayerSlot {
  return stone === 1 ? 'p1' : 'p2';
}

function emptyBoard(size: CaroSize): number[] {
  return new Array(size * size).fill(0);
}

const DIRECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

/**
 * Find the winning line through the last placed stone.
 * - freestyle: 5 or more in a row.
 * - blocked-ends (Vietnamese Caro): exactly 5 in a row with at least one open
 *   end (in-bounds and empty). Overlines (6+) and lines blocked at both ends
 *   do not win.
 */
export function findWinningLine(
  board: number[],
  size: CaroSize,
  rule: CaroRule,
  move: CaroMove,
  player: PlayerSlot,
): CaroMove[] | null {
  const stone = STONE[player];
  if (board[idx(size, move.row, move.col)] !== stone) return null;

  for (const [dr, dc] of DIRECTIONS) {
    const cells: CaroMove[] = [{ row: move.row, col: move.col }];

    let r = move.row - dr;
    let c = move.col - dc;
    while (inBounds(size, r, c) && board[idx(size, r, c)] === stone) {
      cells.unshift({ row: r, col: c });
      r -= dr;
      c -= dc;
    }

    r = move.row + dr;
    c = move.col + dc;
    while (inBounds(size, r, c) && board[idx(size, r, c)] === stone) {
      cells.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    if (cells.length < 5) continue;

    if (rule === 'freestyle') {
      return cells;
    }

    // Vietnamese blocked-ends rule: exactly 5 stones, open on at least one end.
    if (cells.length !== 5) continue;
    const first = cells[0];
    const last = cells[cells.length - 1];
    const beforeR = first.row - dr;
    const beforeC = first.col - dc;
    const afterR = last.row + dr;
    const afterC = last.col + dc;
    const beforeOpen = inBounds(size, beforeR, beforeC) && board[idx(size, beforeR, beforeC)] === 0;
    const afterOpen = inBounds(size, afterR, afterC) && board[idx(size, afterR, afterC)] === 0;
    if (beforeOpen || afterOpen) return cells;
  }
  return null;
}

function buildState(
  size: CaroSize,
  rule: CaroRule,
  board: number[],
  moves: CaroMoveRecord[],
): CaroState {
  const lastRecord = moves.length > 0 ? moves[moves.length - 1] : null;
  const lastMove = lastRecord ? { row: lastRecord.row, col: lastRecord.col } : null;
  const winningLine = lastRecord
    ? findWinningLine(board, size, rule, lastRecord, lastRecord.player)
    : null;
  return { size, rule, board, moves, lastMove, winningLine };
}

function isCaroMove(value: unknown, size: number): value is CaroMove {
  if (!isRecord(value)) return false;
  const { row, col } = value;
  return isInt(row) && isInt(col) && row >= 0 && row < size && col >= 0 && col < size;
}

export const caroEngine: GameEngine<CaroState, CaroMove> = {
  createInitialState(config: RoomConfig): CaroState {
    const size: CaroSize = isCaroSize(config.caroSize) ? config.caroSize : 15;
    const rule: CaroRule = isCaroRule(config.caroRule) ? config.caroRule : 'freestyle';
    return {
      size,
      rule,
      board: emptyBoard(size),
      moves: [],
      lastMove: null,
      winningLine: null,
    };
  },

  getTurn(state: CaroState): PlayerSlot {
    return state.moves.length % 2 === 0 ? 'p1' : 'p2';
  },

  getLegalMoves(state: CaroState, player: PlayerSlot): CaroMove[] {
    if (player !== caroEngine.getTurn(state) || caroEngine.getStatus(state).over) return [];
    const moves: CaroMove[] = [];
    for (let row = 0; row < state.size; row++) {
      for (let col = 0; col < state.size; col++) {
        if (state.board[idx(state.size, row, col)] === 0) moves.push({ row, col });
      }
    }
    return moves;
  },

  applyMove(state: CaroState, move: CaroMove, player: PlayerSlot): CaroState {
    if (player !== caroEngine.getTurn(state)) {
      throw new Error('Chưa đến lượt người chơi này.');
    }
    if (caroEngine.getStatus(state).over) {
      throw new Error('Ván đấu đã kết thúc.');
    }
    if (!isCaroMove(move, state.size)) {
      throw new Error('Nước đi nằm ngoài bàn cờ.');
    }
    const cell = idx(state.size, move.row, move.col);
    if (state.board[cell] !== 0) {
      throw new Error('Ô này đã có quân.');
    }
    const board = state.board.slice();
    board[cell] = STONE[player];
    const moves: CaroMoveRecord[] = [...state.moves, { row: move.row, col: move.col, player }];
    return buildState(state.size, state.rule, board, moves);
  },

  getStatus(state: CaroState): GameStatus {
    if (state.winningLine && state.winningLine.length >= 5) {
      const first = state.winningLine[0];
      const stone = state.board[idx(state.size, first.row, first.col)];
      const winner = playerFromStone(stone);
      const reason =
        state.rule === 'freestyle'
          ? `Nối ${state.winningLine.length} quân — ${caroMetadata.seats[winner].label} thắng!`
          : `Đúng 5 quân, hở đầu — ${caroMetadata.seats[winner].label} thắng!`;
      return { over: true, winner, reason, code: 'five' };
    }
    if (state.moves.length >= state.size * state.size || state.board.every((cell) => cell !== 0)) {
      return { over: true, winner: 'draw', reason: 'Bàn cờ đã kín — hòa!', code: 'board-full' };
    }
    return { over: false, winner: null, reason: '', code: 'playing' };
  },

  undo(state: CaroState): CaroState | null {
    if (state.moves.length === 0) return null;
    const moves = state.moves.slice(0, -1);
    const board = state.board.slice();
    const removed = state.moves[state.moves.length - 1];
    board[idx(state.size, removed.row, removed.col)] = 0;
    return buildState(state.size, state.rule, board, moves);
  },

  rematch(_state: CaroState, config: RoomConfig): CaroState {
    return caroEngine.createInitialState(config);
  },

  historyLength(state: CaroState): number {
    return state.moves.length;
  },

  serialize(state: CaroState): unknown {
    const serialized: CaroSerialized = {
      size: state.size,
      rule: state.rule,
      moves: state.moves.map(({ row, col }) => ({ row, col })),
    };
    return serialized;
  },

  deserialize(raw: unknown, config: RoomConfig): CaroState | null {
    if (!isRecord(raw)) return null;
    const size: CaroSize = isCaroSize(raw.size) ? raw.size : config.caroSize;
    const rule: CaroRule = isCaroRule(raw.rule) ? raw.rule : config.caroRule;
    if (!isCaroSize(size) || !isCaroRule(rule)) return null;
    if (!Array.isArray(raw.moves)) return null;
    if (raw.moves.length > size * size) return null;

    const board = emptyBoard(size);
    const moves: CaroMoveRecord[] = [];
    for (let i = 0; i < raw.moves.length; i++) {
      const candidate = raw.moves[i];
      if (!isCaroMove(candidate, size)) return null;
      const cell = idx(size, candidate.row, candidate.col);
      if (board[cell] !== 0) return null;
      const player: PlayerSlot = i % 2 === 0 ? 'p1' : 'p2';
      board[cell] = STONE[player];
      moves.push({ row: candidate.row, col: candidate.col, player });
    }
    return buildState(size, rule, board, moves);
  },
};

/** Human-friendly coordinate, e.g. H8 (A1 = top-left). */
export function caroCoordLabel(move: CaroMove): string {
  const letters = 'ABCDEFGHJKLMNOPQRST';
  const letter = letters[move.col] ?? String(move.col + 1);
  return `${letter}${move.row + 1}`;
}
