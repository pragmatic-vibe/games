import { describe, expect, it } from 'vitest';
import type { Square } from 'chess.js';

import { DEFAULT_ROOM_CONFIG, type RoomConfig } from '@/core/types';
import {
  chessEngine,
  materialAdvantage,
  pieceGlyph,
  sortCapturedPieces,
  type ChessMove,
  type ChessState,
  type PromotionPiece,
} from './engine';

const chessConfig: RoomConfig = { ...DEFAULT_ROOM_CONFIG, gameId: 'chess' };

function play(state: ChessState, from: Square, to: Square, promotion?: PromotionPiece): ChessState {
  const player = chessEngine.getTurn(state);
  const legal = chessEngine
    .getLegalMoves(state, player)
    .find((move) => move.from === from && move.to === to && (promotion ? move.promotion === promotion : true));
  if (!legal) throw new Error(`No legal move ${from}${to}`);
  return chessEngine.applyMove(state, legal, player);
}

function playLine(state: ChessState, moves: Array<[Square, Square]>): ChessState {
  let current = state;
  for (const [from, to] of moves) current = play(current, from, to);
  return current;
}

describe('Chess engine — basics', () => {
  it('starts from the standard position with White (P1) to move', () => {
    const state = chessEngine.createInitialState(chessConfig);
    expect(state.turn).toBe('p1');
    expect(state.inCheck).toBe(false);
    expect(state.history).toEqual([]);
    expect(state.capturedBy).toEqual({ p1: [], p2: [] });
    expect(state.lastMove).toBeNull();
    expect(chessEngine.getTurn(state)).toBe('p1');
    expect(chessEngine.historyLength(state)).toBe(0);
    expect(chessEngine.getLegalMoves(state, 'p1')).toHaveLength(20);
    expect(chessEngine.getLegalMoves(state, 'p2')).toEqual([]);
    expect(chessEngine.getStatus(state)).toMatchObject({ over: false, winner: null });
  });

  it('applies moves, flips turns, records SAN and rejects illegal moves', () => {
    let state = chessEngine.createInitialState(chessConfig);
    expect(() => chessEngine.applyMove(state, { from: 'e2', to: 'e5' }, 'p1')).toThrow();
    expect(() => chessEngine.applyMove(state, { from: 'e2', to: 'e4' }, 'p2')).toThrow();
    expect(() => chessEngine.applyMove(state, { from: 'zz' as Square, to: 'e4' }, 'p1')).toThrow();

    state = play(state, 'e2', 'e4');
    expect(state.turn).toBe('p2');
    expect(state.history).toHaveLength(1);
    expect(state.history[0]).toMatchObject({ san: 'e4', from: 'e2', to: 'e4', color: 'p1', piece: 'p' });
    expect(state.lastMove).toEqual({ from: 'e2', to: 'e4' });
    expect(state.fen).toContain('4P3');
    expect(() => chessEngine.applyMove(chessEngine.createInitialState(chessConfig), { from: 'e2', to: 'e4' }, 'p1')).not.toThrow();
    expect(() => play(state, 'e7', 'e5')).not.toThrow();
  });

  it('tracks captures, captured pieces by side and material advantage', () => {
    let state = chessEngine.createInitialState(chessConfig);
    state = playLine(state, [
      ['e2', 'e4'],
      ['d7', 'd5'],
      ['e4', 'd5'],
    ]);
    expect(state.history).toHaveLength(3);
    expect(state.history[2]).toMatchObject({ from: 'e4', to: 'd5', captured: 'p', color: 'p1' });
    expect(state.capturedBy.p1).toEqual(['p']);
    expect(state.capturedBy.p2).toEqual([]);
    expect(materialAdvantage(state)).toBe(1);
    expect(state.lastMove).toEqual({ from: 'e4', to: 'd5' });

    state = playLine(state, [['d8', 'd5']]);
    expect(state.capturedBy.p2).toEqual(['p']);
    expect(state.capturedBy.p1).toEqual(['p']);
    expect(materialAdvantage(state)).toBe(0);
    expect(sortCapturedPieces(['p', 'q', 'n', 'r'])).toEqual(['q', 'r', 'n', 'p']);
    expect(pieceGlyph('w', 'k')).toBe('♔');
    expect(pieceGlyph('b', 'q')).toBe('♛');
  });

  it('supports castling for both sides', () => {
    let state = chessEngine.createInitialState(chessConfig);
    const castleMoves: Array<[Square, Square]> = [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f1', 'c4'],
      ['f8', 'c5'],
      ['e1', 'g1'],
      ['e8', 'g8'],
    ];
    for (const [from, to] of castleMoves) {
      const before = state;
      const move = chessEngine
        .getLegalMoves(before, chessEngine.getTurn(before))
        .find((candidate) => candidate.from === from && candidate.to === to);
      expect(move, `${from}${to}`).toBeTruthy();
      state = chessEngine.applyMove(before, move!, chessEngine.getTurn(before));
    }
    const sans = state.history.map((item) => item.san);
    expect(sans.filter((san) => san === 'O-O')).toHaveLength(2);
    const rows = state.fen.split(' ')[0].split('/');
    expect(rows[0].endsWith('rk1')).toBe(true); // black king g8 + rook f8
    expect(rows[7].endsWith('RK1')).toBe(true); // white king g1 + rook f1
  });

  it('supports en passant capture', () => {
    let state = chessEngine.createInitialState(chessConfig);
    state = playLine(state, [
      ['e2', 'e4'],
      ['a7', 'a6'],
      ['e4', 'e5'],
      ['d7', 'd5'],
      ['e5', 'd6'],
    ]);
    expect(state.history[state.history.length - 1]).toMatchObject({
      san: 'exd6',
      from: 'e5',
      to: 'd6',
      captured: 'p',
    });
    expect(state.capturedBy.p1).toEqual(['p']);
    // Black's d-pawn disappeared from d5 and White's pawn now sits on d6
    const rows = state.fen.split(' ')[0].split('/');
    // a6 has black's pawn, d6 now holds white's pawn; black pawn on d5 was captured en passant.
    expect(rows[2]).toBe('p2P4');
    expect(rows[3]).toBe('8');
  });

  it('promotes with the chosen piece (and exposes the four choices)', () => {
    // White pawn on a7, black king on h8, white king e1 — white to move.
    const customFen = '7k/P7/8/8/8/8/8/4K3 w - - 0 1';
    let state = chessEngine.deserialize({ fen: customFen, pgn: '' }, chessConfig);
    expect(state).not.toBeNull();
    expect(state!.turn).toBe('p1');
    const promoMoves = chessEngine
      .getLegalMoves(state!, 'p1')
      .filter((move) => move.from === 'a7' && move.to === 'a8');
    expect(promoMoves.map((move) => move.promotion).sort()).toEqual(['b', 'n', 'q', 'r']);

    state = play(state!, 'a7', 'a8', 'q');
    expect(state!.history).toHaveLength(1);
    expect(state!.history[0]).toMatchObject({ san: 'a8=Q+', promotion: 'q', piece: 'p' });
    expect(state!.fen.split(' ')[0].startsWith('Q6k')).toBe(true);
    expect(state!.inCheck).toBe(true);

    const undone = chessEngine.undo(state!);
    expect(undone!.history).toHaveLength(0);
    expect(undone!.fen.startsWith('7k/P7')).toBe(true);
  });
});

describe('Chess engine — check, checkmate & draws', () => {
  it("detects Fool's Mate as checkmate for the second player", () => {
    let state = chessEngine.createInitialState(chessConfig);
    state = playLine(state, [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ]);
    const status = chessEngine.getStatus(state);
    expect(status).toMatchObject({ over: true, winner: 'p2', code: 'checkmate', reason: 'Chiếu bí!' });
    expect(state.inCheck).toBe(true);
    expect(state.history[state.history.length - 1].san).toBe('Qh4#');
    expect(chessEngine.getTurn(state)).toBe('p1');
    expect(chessEngine.getLegalMoves(state, 'p1')).toEqual([]);
    expect(() => chessEngine.applyMove(state, { from: 'e2', to: 'e4' }, 'p1')).toThrow();
  });

  it('detects check without ending the game (and exposes check state)', () => {
    let state = chessEngine.createInitialState(chessConfig);
    // 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6?? 4.Qxf7# is mate; use a simple check instead:
    state = playLine(state, [
      ['e2', 'e4'],
      ['f7', 'f6'],
      ['d1', 'h5'],
    ]);
    expect(state.inCheck).toBe(true);
    expect(state.history[state.history.length - 1].san).toBe('Qh5+');
    const status = chessEngine.getStatus(state);
    expect(status.over).toBe(false);
    const replies = chessEngine.getLegalMoves(state, 'p2');
    expect(replies.length).toBeGreaterThan(0);
  });

  it('detects stalemate as a draw', () => {
    const stalemateFen = 'k7/8/1QK5/8/8/8/8/8 b - - 0 1';
    const state = chessEngine.deserialize({ fen: stalemateFen, pgn: '' }, chessConfig)!;
    expect(chessEngine.getTurn(state)).toBe('p2');
    expect(state.inCheck).toBe(false);
    expect(chessEngine.getStatus(state)).toMatchObject({
      over: true,
      winner: 'draw',
      code: 'stalemate',
    });
    expect(chessEngine.getLegalMoves(state, 'p2')).toEqual([]);
  });

  it('detects insufficient material as a draw', () => {
    const state = chessEngine.deserialize({ fen: '7k/8/8/8/8/8/8/4K3 w - - 0 1', pgn: '' }, chessConfig)!;
    expect(chessEngine.getStatus(state)).toMatchObject({ over: true, winner: 'draw', code: 'insufficient' });
  });

  it('detects threefold repetition as a draw', () => {
    let state = chessEngine.createInitialState(chessConfig);
    const shuffle: Array<[Square, Square]> = [
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'],
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'],
    ];
    for (const [from, to] of shuffle) state = play(state, from, to);
    expect(state.history).toHaveLength(8);
    expect(chessEngine.getStatus(state)).toMatchObject({ over: true, winner: 'draw', code: 'threefold' });
  });
});

describe('Chess engine — undo, rematch & serialization', () => {
  it('undoes moves back to the initial position and returns null when empty', () => {
    const initial = chessEngine.createInitialState(chessConfig);
    expect(chessEngine.undo(initial)).toBeNull();
    let state = play(initial, 'e2', 'e4');
    state = play(state, 'e7', 'e5');
    const one = chessEngine.undo(state);
    expect(one).not.toBeNull();
    expect(one!.history).toHaveLength(1);
    expect(one!.turn).toBe('p2');
    expect(one!.fen.split(' ')[1]).toBe('b');
    const zero = chessEngine.undo(one!);
    expect(zero!.history).toHaveLength(0);
    expect(zero!.fen).toBe(initial.fen);
    expect(chessEngine.undo(zero!)).toBeNull();
  });

  it('rematch resets to the standard start position', () => {
    let state = play(chessEngine.createInitialState(chessConfig), 'e2', 'e4');
    const fresh = chessEngine.rematch(state, chessConfig);
    expect(fresh.fen).toBe(chessEngine.createInitialState(chessConfig).fen);
    expect(fresh.history).toEqual([]);
    expect(fresh.capturedBy).toEqual({ p1: [], p2: [] });
    expect(fresh.turn).toBe('p1');
  });

  it('round-trips through JSON serialization and rejects invalid payloads', () => {
    let state = chessEngine.createInitialState(chessConfig);
    state = playLine(state, [
      ['e2', 'e4'],
      ['d7', 'd5'],
      ['e4', 'd5'],
      ['d8', 'd5'],
    ]);
    const serialized = chessEngine.serialize(state);
    expect(serialized).toMatchObject({ fen: expect.any(String), pgn: expect.any(String) });
    const restored = chessEngine.deserialize(JSON.parse(JSON.stringify(serialized)), chessConfig);
    expect(restored).not.toBeNull();
    expect(restored!.fen).toBe(state.fen);
    expect(restored!.history).toEqual(state.history);
    expect(restored!.capturedBy).toEqual(state.capturedBy);
    expect(restored!.turn).toBe(state.turn);
    expect(chessEngine.getStatus(restored!)).toEqual(chessEngine.getStatus(state));

    expect(chessEngine.deserialize(null, chessConfig)).toBeNull();
    expect(chessEngine.deserialize('nope', chessConfig)).toBeNull();
    expect(chessEngine.deserialize({}, chessConfig)).toBeNull();
    expect(chessEngine.deserialize({ fen: 'not-a-fen', pgn: '' }, chessConfig)).toBeNull();
    expect(chessEngine.deserialize({ fen: '', pgn: '1. e4 e5 ???' }, chessConfig)).toBeNull();
  });

  it('handles custom positions with explicit from/to moves', () => {
    const state = chessEngine.deserialize({ fen: '7k/P7/8/8/8/8/8/4K3 w - - 0 1', pgn: '' }, chessConfig)!;
    const move: ChessMove = { from: 'a7', to: 'a8', promotion: 'n' };
    const next = chessEngine.applyMove(state, move, 'p1');
    expect(next.history[0].san).toBe('a8=N');
    expect(next.fen.split(' ')[0].startsWith('N6k')).toBe(true);
  });
});
