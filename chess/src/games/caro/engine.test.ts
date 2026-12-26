import { describe, expect, it } from 'vitest';

import { DEFAULT_ROOM_CONFIG, type RoomConfig } from '@/core/types';
import {
  caroCoordLabel,
  caroEngine,
  findWinningLine,
  type CaroMove,
  type CaroState,
} from './engine';

const caroConfig = (overrides: Partial<RoomConfig> = {}): RoomConfig => ({
  ...DEFAULT_ROOM_CONFIG,
  gameId: 'caro',
  caroSize: 15,
  caroRule: 'freestyle',
  ...overrides,
});

function play(state: CaroState, row: number, col: number): CaroState {
  const player = caroEngine.getTurn(state);
  return caroEngine.applyMove(state, { row, col }, player);
}

describe('Caro engine — setup & turns', () => {
  it('creates 15×15 / 19×19 boards with the configured rule and P1 to move', () => {
    const s15 = caroEngine.createInitialState(caroConfig({ caroSize: 15 }));
    expect(s15.size).toBe(15);
    expect(s15.board).toHaveLength(225);
    expect(s15.board.every((cell) => cell === 0)).toBe(true);
    expect(s15.moves).toHaveLength(0);
    expect(s15.rule).toBe('freestyle');
    expect(caroEngine.getTurn(s15)).toBe('p1');
    expect(caroEngine.historyLength(s15)).toBe(0);
    expect(caroEngine.getLegalMoves(s15, 'p1')).toHaveLength(225);
    expect(caroEngine.getLegalMoves(s15, 'p2')).toHaveLength(0);
    expect(caroEngine.getStatus(s15)).toMatchObject({ over: false, winner: null });

    const s19 = caroEngine.createInitialState(caroConfig({ caroSize: 19, caroRule: 'blocked-ends' }));
    expect(s19.size).toBe(19);
    expect(s19.board).toHaveLength(361);
    expect(s19.rule).toBe('blocked-ends');
  });

  it('alternates turns and rejects illegal moves', () => {
    let state = caroEngine.createInitialState(caroConfig());
    expect(() => caroEngine.applyMove(state, { row: 7, col: 7 }, 'p2')).toThrow();
    expect(() => caroEngine.applyMove(state, { row: -1, col: 0 }, 'p1')).toThrow();
    expect(() => caroEngine.applyMove(state, { row: 15, col: 0 }, 'p1')).toThrow();
    expect(() => caroEngine.applyMove(state, { row: 1.5, col: 2 }, 'p1')).toThrow();

    state = play(state, 7, 7);
    expect(state.board[7 * 15 + 7]).toBe(1);
    expect(state.moves).toHaveLength(1);
    expect(state.lastMove).toEqual({ row: 7, col: 7 });
    expect(caroEngine.getTurn(state)).toBe('p2');
    expect(caroEngine.getLegalMoves(state, 'p2')).toHaveLength(224);
    expect(caroEngine.getLegalMoves(state, 'p1')).toHaveLength(0);

    expect(() => caroEngine.applyMove(state, { row: 7, col: 7 }, 'p2')).toThrow();
    expect(() => caroEngine.applyMove(state, { row: 0, col: 0 }, 'p1')).toThrow();

    state = play(state, 6, 7);
    expect(state.board[6 * 15 + 7]).toBe(2);
    expect(caroEngine.getTurn(state)).toBe('p1');
  });

  it('formats board coordinates (A1 = top-left, skipping I)', () => {
    expect(caroCoordLabel({ row: 0, col: 0 })).toBe('A1');
    expect(caroCoordLabel({ row: 7, col: 7 })).toBe('H8');
    expect(caroCoordLabel({ row: 14, col: 8 })).toBe('J15');
    expect(caroCoordLabel({ row: 18, col: 18 })).toBe('T19');
  });
});

describe('Caro engine — winning lines', () => {
  it('Freestyle: wins with 5 in a row horizontally, vertically and diagonally', () => {
    // Horizontal
    let state = caroEngine.createInitialState(caroConfig());
    const horizontal: Array<[number, number]> = [
      [7, 3],
      [0, 0],
      [7, 4],
      [0, 1],
      [7, 5],
      [0, 2],
      [7, 6],
      [0, 3],
      [7, 7],
    ];
    for (const [r, c] of horizontal) state = play(state, r, c);
    let status = caroEngine.getStatus(state);
    expect(status).toMatchObject({ over: true, winner: 'p1', code: 'five' });
    expect(state.winningLine).toHaveLength(5);
    expect(caroEngine.getLegalMoves(state, 'p2')).toEqual([]);
    expect(() => caroEngine.applyMove(state, { row: 8, col: 8 }, 'p2')).toThrow();

    // Vertical (P2 wins)
    state = caroEngine.createInitialState(caroConfig());
    const vertical: Array<[number, number]> = [
      [0, 0],
      [5, 10],
      [0, 2],
      [6, 10],
      [0, 4],
      [7, 10],
      [0, 6],
      [8, 10],
      [0, 8],
      [9, 10],
    ];
    for (const [r, c] of vertical) state = play(state, r, c);
    status = caroEngine.getStatus(state);
    expect(status).toMatchObject({ over: true, winner: 'p2', code: 'five' });
    expect(state.winningLine).toEqual([
      { row: 5, col: 10 },
      { row: 6, col: 10 },
      { row: 7, col: 10 },
      { row: 8, col: 10 },
      { row: 9, col: 10 },
    ]);

    // Diagonal (P1)
    state = caroEngine.createInitialState(caroConfig());
    const diagonal: Array<[number, number]> = [
      [3, 4],
      [0, 0],
      [4, 5],
      [0, 2],
      [5, 6],
      [0, 4],
      [6, 7],
      [0, 6],
      [7, 8],
    ];
    for (const [r, c] of diagonal) state = play(state, r, c);
    status = caroEngine.getStatus(state);
    expect(status).toMatchObject({ over: true, winner: 'p1', code: 'five' });
    expect(state.winningLine?.map((m) => `${m.row},${m.col}`)).toEqual([
      '3,4',
      '4,5',
      '5,6',
      '6,7',
      '7,8',
    ]);
  });

  it('Freestyle: detection accepts overlines (6+ stones)', () => {
    const size = 15;
    const board = new Array(size * size).fill(0);
    for (let c = 2; c <= 7; c++) board[5 * size + c] = 1; // 6 stones
    const line = findWinningLine(board, size, 'freestyle', { row: 5, col: 6 }, 'p1');
    expect(line).toHaveLength(6);
    expect(line?.[0]).toEqual({ row: 5, col: 2 });
    expect(line?.[5]).toEqual({ row: 5, col: 7 });
  });

  it('Blocked-ends: exact 5 with an open end wins', () => {
    let state = caroEngine.createInitialState(caroConfig({ caroRule: 'blocked-ends' }));
    const moves: Array<[number, number]> = [
      [7, 4],
      [7, 3], // blocks left end
      [7, 5],
      [0, 0],
      [7, 6],
      [0, 1],
      [7, 7],
      [0, 2],
      [7, 8], // right end (7,9) remains open
    ];
    for (const [r, c] of moves) state = play(state, r, c);
    expect(caroEngine.getStatus(state)).toMatchObject({ over: true, winner: 'p1', code: 'five' });
    expect(state.winningLine).toHaveLength(5);
  });

  it('Blocked-ends: 5 stones blocked on both ends do NOT win', () => {
    let state = caroEngine.createInitialState(caroConfig({ caroRule: 'blocked-ends' }));
    const moves: Array<[number, number]> = [
      [7, 4],
      [7, 3], // left blocker
      [7, 5],
      [7, 9], // right blocker
      [7, 6],
      [0, 0],
      [7, 7],
      [0, 1],
      [7, 8],
    ];
    for (const [r, c] of moves) state = play(state, r, c);
    expect(state.winningLine).toBeNull();
    expect(caroEngine.getStatus(state)).toMatchObject({ over: false, winner: null });
  });

  it('Blocked-ends: board edges count as blocked ends (both ends blocked by edge + stone)', () => {
    let state = caroEngine.createInitialState(caroConfig({ caroRule: 'blocked-ends' }));
    const moves: Array<[number, number]> = [
      [0, 0],
      [0, 5], // blocks right of cells (0,0..4); left is the board edge
      [0, 1],
      [1, 10],
      [0, 2],
      [1, 11],
      [0, 3],
      [1, 12],
      [0, 4],
    ];
    for (const [r, c] of moves) state = play(state, r, c);
    expect(state.winningLine).toBeNull();
    expect(caroEngine.getStatus(state).over).toBe(false);
  });

  it('Blocked-ends: 5 stones at the corner with one open end still win', () => {
    let state = caroEngine.createInitialState(caroConfig({ caroRule: 'blocked-ends' }));
    const moves: Array<[number, number]> = [
      [0, 0],
      [1, 10],
      [0, 1],
      [1, 11],
      [0, 2],
      [1, 12],
      [0, 3],
      [1, 13],
      [0, 4], // (0,5) remains open
    ];
    for (const [r, c] of moves) state = play(state, r, c);
    expect(caroEngine.getStatus(state)).toMatchObject({ over: true, winner: 'p1', code: 'five' });
    expect(state.winningLine).toHaveLength(5);
  });

  it('Blocked-ends: overlines (6+) never count as a win', () => {
    const size = 15;
    const board = new Array(size * size).fill(0);
    for (let c = 2; c <= 7; c++) board[5 * size + c] = 1; // 6 in a row, open both ends
    expect(findWinningLine(board, size, 'blocked-ends', { row: 5, col: 6 }, 'p1')).toBeNull();
    // Four in a row never wins either
    for (let c = 2; c <= 8; c++) board[5 * size + c] = 0;
    for (let c = 2; c <= 5; c++) board[5 * size + c] = 1;
    expect(findWinningLine(board, size, 'blocked-ends', { row: 5, col: 5 }, 'p1')).toBeNull();
    // Exactly five, open both ends, wins
    board[5 * size + 6] = 1;
    expect(findWinningLine(board, size, 'blocked-ends', { row: 5, col: 6 }, 'p1')).toHaveLength(5);
  });

  it('reports a full board as a draw', () => {
    const size = 15;
    const fake = {
      size,
      rule: 'freestyle',
      board: new Array(size * size).fill(1),
      moves: new Array(size * size).fill({ row: 0, col: 0, player: 'p1' }),
      lastMove: null,
      winningLine: null,
    } as unknown as CaroState;
    expect(caroEngine.getStatus(fake)).toMatchObject({ over: true, winner: 'draw', code: 'board-full' });
  });
});

describe('Caro engine — undo, rematch & serialization', () => {
  it('undoes the last move and restores the previous turn', () => {
    const empty = caroEngine.createInitialState(caroConfig());
    expect(caroEngine.undo(empty)).toBeNull();
    let state = play(empty, 7, 7);
    state = play(state, 7, 8);
    expect(state.moves).toHaveLength(2);
    const undone = caroEngine.undo(state);
    expect(undone).not.toBeNull();
    expect(undone!.moves).toHaveLength(1);
    expect(undone!.board[7 * 15 + 8]).toBe(0);
    expect(undone!.board[7 * 15 + 7]).toBe(1);
    expect(undone!.lastMove).toEqual({ row: 7, col: 7 });
    expect(caroEngine.getTurn(undone!)).toBe('p2');
    expect(caroEngine.historyLength(undone!)).toBe(1);
  });

  it('rematch resets the board with the same config', () => {
    let state = caroEngine.createInitialState(caroConfig({ caroSize: 19, caroRule: 'blocked-ends' }));
    state = play(state, 4, 4);
    const fresh = caroEngine.rematch(state, caroConfig({ caroSize: 19, caroRule: 'blocked-ends' }));
    expect(fresh.moves).toHaveLength(0);
    expect(fresh.board.every((cell) => cell === 0)).toBe(true);
    expect(fresh.size).toBe(19);
    expect(fresh.rule).toBe('blocked-ends');
    expect(caroEngine.getTurn(fresh)).toBe('p1');
  });

  it('serializes to JSON and restores identical state, rejecting malformed payloads', () => {
    let state = caroEngine.createInitialState(caroConfig());
    const seq: CaroMove[] = [
      { row: 7, col: 7 },
      { row: 7, col: 8 },
      { row: 8, col: 7 },
      { row: 8, col: 8 },
      { row: 9, col: 7 },
    ];
    for (const move of seq) state = play(state, move.row, move.col);
    const serialized = caroEngine.serialize(state);
    const json = JSON.parse(JSON.stringify(serialized));
    const restored = caroEngine.deserialize(json, caroConfig());
    expect(restored).not.toBeNull();
    expect(restored!.size).toBe(state.size);
    expect(restored!.rule).toBe(state.rule);
    expect(restored!.board).toEqual(state.board);
    expect(restored!.moves).toEqual(state.moves);
    expect(restored!.lastMove).toEqual(state.lastMove);
    expect(restored!.winningLine).toEqual(state.winningLine);
    expect(caroEngine.getTurn(restored!)).toBe('p2');

    expect(caroEngine.deserialize(null, caroConfig())).toBeNull();
    expect(caroEngine.deserialize({ size: 15, rule: 'freestyle', moves: 'nope' }, caroConfig())).toBeNull();
    expect(
      caroEngine.deserialize({ size: 15, rule: 'freestyle', moves: [{ row: 99, col: 0 }] }, caroConfig()),
    ).toBeNull();
    expect(
      caroEngine.deserialize(
        { size: 15, rule: 'freestyle', moves: [{ row: 1, col: 1 }, { row: 1, col: 1 }] },
        caroConfig(),
      ),
    ).toBeNull();
  });
});
