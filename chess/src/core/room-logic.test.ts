import { describe, expect, it } from 'vitest';

import { DEFAULT_ROOM_CONFIG, isRoomSnapshot, seatOf, type RoomConfig, type RoomSnapshot } from './types';
import {
  applyLocalDraw,
  applyLocalRematch,
  applyLocalResign,
  applyLocalUndo,
  applyRoomIntent,
  applyTimeoutOutcome,
  createInitialSnapshot,
  deserializeSnapshotState,
  parseIntentMessage,
  parseStateMessage,
  resolveRoomStatus,
  shouldAcceptRemoteSnapshot,
} from './room-logic';
import { getGameEngine } from './game-registry';
import type { ChessState } from '@/games/chess/engine';
import type { CaroState } from '@/games/caro/engine';

const caroConfig: RoomConfig = {
  gameId: 'caro',
  turnSeconds: 30,
  caroRule: 'freestyle',
  caroSize: 15,
};

const chessConfig: RoomConfig = {
  ...DEFAULT_ROOM_CONFIG,
  gameId: 'chess',
  turnSeconds: 0,
};

function fresh(overrides: Partial<Parameters<typeof createInitialSnapshot>[0]> = {}): RoomSnapshot {
  return createInitialSnapshot({
    roomId: 'abcde',
    config: caroConfig,
    p1: 'host',
    p2: null,
    now: 1000,
    ...overrides,
  });
}

function withGuest(overrides: Partial<Parameters<typeof createInitialSnapshot>[0]> = {}): RoomSnapshot {
  const snap = fresh(overrides);
  const next = applyRoomIntent(snap, 'guest', { type: 'hello' }, 30000, 1001);
  if (!next) throw new Error('Could not seat guest');
  return next;
}

function moveIntent(snap: RoomSnapshot, from: string, move: unknown, remaining = 30000, now = 2000): RoomSnapshot | null {
  return applyRoomIntent(snap, from, { type: 'move', move }, remaining, now);
}

describe('Snapshot creation & seats', () => {
  it('creates an initialized snapshot with normalized config, seats and active clock', () => {
    const snap = fresh();
    expect(snap.version).toBe(1);
    expect(snap.roomId).toBe('abcde');
    expect(snap.config).toEqual(caroConfig);
    expect(snap.seats).toEqual({ p1: 'host', p2: null });
    expect(snap.outcome).toBeNull();
    expect(snap.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    expect(snap.gameStartedAt).toBe(1000);
    expect(snap.updatedAt).toBe(1000);
    expect(isRoomSnapshot(snap)).toBe(true);
    const state = deserializeSnapshotState(snap) as CaroState;
    expect(state.size).toBe(15);
    expect(state.moves).toHaveLength(0);
    expect(resolveRoomStatus(snap, state)).toMatchObject({ over: false, winner: null });
    expect(seatOf(snap, 'host')).toBe('p1');
    expect(seatOf(snap, 'guest')).toBe('spectator');
  });

  it('seats the first newcomer as P2 and ignores later/self hello intents', () => {
    const snap = fresh();
    const seated = applyRoomIntent(snap, 'guest', { type: 'hello' }, 30000, 1500)!;
    expect(seated.seats).toEqual({ p1: 'host', p2: 'guest' });
    expect(seated.version).toBe(2);
    expect(seatOf(seated, 'guest')).toBe('p2');
    expect(applyRoomIntent(seated, 'other', { type: 'hello' }, 30000, 1600)).toBeNull();
    expect(applyRoomIntent(seated, 'host', { type: 'hello' }, 30000, 1600)).toBeNull();
    expect(applyRoomIntent(seated, 'guest', { type: 'hello' }, 30000, 1600)).toBeNull();
    expect(applyRoomIntent(seated, '', { type: 'hello' }, 30000, 1600)).toBeNull();
    expect(applyRoomIntent(seated, 'guest', { type: 'request_state' }, 30000, 1600)).toBeNull();
  });
});

describe('Moves & turn clock', () => {
  it('applies valid moves for the side to move, rejects invalid/out-of-turn/spectator moves', () => {
    const snap = withGuest();
    expect(moveIntent(snap, 'spectator', { row: 7, col: 7 })).toBeNull();
    expect(moveIntent(snap, 'guest', { row: 7, col: 7 })).toBeNull(); // P2 cannot move first

    const afterHost = moveIntent(snap, 'host', { row: 7, col: 7 }, 25000, 3000)!;
    expect(afterHost.version).toBe(3);
    expect(afterHost.updatedAt).toBe(3000);
    expect(afterHost.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 }); // reset on turn change
    const caro = deserializeSnapshotState(afterHost) as CaroState;
    expect(caro.moves).toHaveLength(1);
    expect(getGameEngine('caro').getTurn(caro)).toBe('p2');

    expect(moveIntent(afterHost, 'host', { row: 8, col: 8 })).toBeNull(); // out of turn
    expect(moveIntent(afterHost, 'guest', { row: 7, col: 7 })).toBeNull(); // occupied
    expect(moveIntent(afterHost, 'guest', { row: 99, col: 0 })).toBeNull(); // out of bounds
    expect(moveIntent(afterHost, 'guest', null)).toBeNull(); // malformed move

    const afterGuest = moveIntent(afterHost, 'guest', { row: 8, col: 8 }, 30000, 4000)!;
    expect(afterGuest.version).toBe(4);
    expect(getGameEngine('caro').getTurn(deserializeSnapshotState(afterGuest) as CaroState)).toBe('p1');
  });

  it('carries remaining clock time on non-turn updates and resets on moves', () => {
    const snap = withGuest();
    const moved = moveIntent(snap, 'host', { row: 7, col: 7 }, 30000, 2000)!;
    expect(moved.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    // P2 offers a draw mid-turn with 12.345s left on P1's clock
    const offered = applyRoomIntent(moved, 'guest', { type: 'draw_offer' }, 12345, 2500)!;
    expect(offered.version).toBe(moved.version + 1);
    expect(offered.pendingDraw).toEqual({ from: 'p2' });
    expect(offered.turnClock).toEqual({ durationMs: 30000, remainingMs: 12345 });
    // P1 declines a bit later: remaining carried again
    const declined = applyRoomIntent(offered, 'host', { type: 'respond_draw', accept: false }, 9000, 3000)!;
    expect(declined.pendingDraw).toBeNull();
    expect(declined.turnClock).toEqual({ durationMs: 30000, remainingMs: 9000 });
  });

  it('applies chess moves through the same reducer', () => {
    const snap = fresh({ config: chessConfig, p1: 'host', p2: 'guest' });
    const moved = moveIntent(snap, 'host', { from: 'e2', to: 'e4' }, 0, 2000)!;
    const chess = deserializeSnapshotState(moved) as ChessState;
    expect(chess.history).toHaveLength(1);
    expect(chess.history[0].san).toBe('e4');
    expect(resolveRoomStatus(moved, chess).over).toBe(false);
    expect(moveIntent(moved, 'host', { from: 'e7', to: 'e5' })).toBeNull();
    expect(moveIntent(moved, 'guest', { from: 'e2', to: 'e4' })).toBeNull();
    const replied = moveIntent(moved, 'guest', { from: 'e7', to: 'e5' }, 0, 3000)!;
    expect((deserializeSnapshotState(replied) as ChessState).history).toHaveLength(2);
    expect(replied.turnClock).toEqual({ durationMs: 0, remainingMs: 0 });
  });
});

describe('Undo, draw, resign & rematch', () => {
  it('handles undo request / accept / decline with the right roles and ids', () => {
    const snap = withGuest();
    expect(applyRoomIntent(snap, 'host', { type: 'undo_request' }, 30000, 2000)).toBeNull(); // no moves yet

    const moved = moveIntent(snap, 'host', { row: 7, col: 7 }, 30000, 2000)!;
    const moved2 = moveIntent(moved, 'guest', { row: 8, col: 8 }, 30000, 2500)!;
    const requested = applyRoomIntent(moved2, 'host', { type: 'undo_request' }, 22000, 3000)!;
    expect(requested.pendingUndo).toMatchObject({ from: 'p1' });
    const requestId = requested.pendingUndo!.id;
    expect(requested.turnClock).toEqual({ durationMs: 30000, remainingMs: 22000 });

    // can't stack requests or move while undo pending
    expect(applyRoomIntent(requested, 'host', { type: 'undo_request' }, 22000, 3100)).toBeNull();
    expect(moveIntent(requested, 'host', { row: 1, col: 1 })).toBeNull();
    // requester can't answer own request; wrong id ignored
    expect(applyRoomIntent(requested, 'host', { type: 'respond_undo', requestId, accept: true }, 22000, 3200)).toBeNull();
    expect(applyRoomIntent(requested, 'guest', { type: 'respond_undo', requestId: 'nope', accept: true }, 22000, 3200)).toBeNull();
    // spectators rejected
    expect(applyRoomIntent(requested, 'spec', { type: 'respond_undo', requestId, accept: true }, 22000, 3200)).toBeNull();

    // decline clears pending, keeps board
    const declined = applyRoomIntent(requested, 'guest', { type: 'respond_undo', requestId, accept: false }, 21000, 3300)!;
    expect(declined.pendingUndo).toBeNull();
    expect((deserializeSnapshotState(declined) as CaroState).moves).toHaveLength(2);
    expect(declined.version).toBe(requested.version + 1);

    // request again then accept → last move undone, clock reset
    const requested2 = applyRoomIntent(declined, 'host', { type: 'undo_request' }, 20000, 3400)!;
    const accepted = applyRoomIntent(
      requested2,
      'guest',
      { type: 'respond_undo', requestId: requested2.pendingUndo!.id, accept: true },
      19000,
      3500,
    )!;
    const state = deserializeSnapshotState(accepted) as CaroState;
    expect(state.moves).toHaveLength(1);
    expect(state.board[8 * 15 + 8]).toBe(0);
    expect(accepted.pendingUndo).toBeNull();
    expect(accepted.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    expect(getGameEngine('caro').getTurn(state)).toBe('p2');
  });

  it('handles draw offers / agreement / decline', () => {
    const snap = withGuest();
    const offered = applyRoomIntent(snap, 'p1' === 'p1' ? 'host' : 'host', { type: 'draw_offer' }, 30000, 2000)!;
    expect(offered.pendingDraw).toEqual({ from: 'p1' });
    expect(applyRoomIntent(offered, 'host', { type: 'draw_offer' }, 30000, 2100)).toBeNull(); // already pending
    expect(applyRoomIntent(offered, 'host', { type: 'respond_draw', accept: true }, 30000, 2200)).toBeNull(); // own offer
    expect(applyRoomIntent(offered, 'spec', { type: 'respond_draw', accept: true }, 30000, 2200)).toBeNull();

    const declined = applyRoomIntent(offered, 'guest', { type: 'respond_draw', accept: false }, 28000, 2300)!;
    expect(declined.pendingDraw).toBeNull();
    expect(declined.outcome).toBeNull();
    expect(declined.version).toBe(offered.version + 1);

    const offeredAgain = applyRoomIntent(declined, 'guest', { type: 'draw_offer' }, 27000, 2400)!;
    expect(offeredAgain.pendingDraw).toEqual({ from: 'p2' });
    const accepted = applyRoomIntent(offeredAgain, 'host', { type: 'respond_draw', accept: true }, 26000, 2500)!;
    expect(accepted.outcome).toMatchObject({ type: 'draw', winner: null, at: 2500 });
    expect(accepted.pendingDraw).toBeNull();
    expect(accepted.version).toBe(offeredAgain.version + 1);
    const status = resolveRoomStatus(accepted);
    expect(status).toMatchObject({ over: true, winner: 'draw', code: 'draw' });
    // Game is over: moves and further offers are ignored
    expect(moveIntent(accepted, 'host', { row: 7, col: 7 })).toBeNull();
    expect(applyRoomIntent(accepted, 'host', { type: 'draw_offer' }, 26000, 2600)).toBeNull();
    expect(applyRoomIntent(accepted, 'host', { type: 'undo_request' }, 26000, 2600)).toBeNull();
  });

  it('handles resign and rematch offer / accept / decline', () => {
    const snap = withGuest();
    expect(applyRoomIntent(snap, 'host', { type: 'rematch_offer' }, 30000, 1500)).toBeNull(); // not over yet
    const resigned = applyRoomIntent(snap, 'host', { type: 'resign' }, 30000, 2000)!;
    expect(resigned.outcome).toMatchObject({ type: 'resign', winner: 'p2', at: 2000 });
    expect(resigned.outcome!.reason).toContain('Đen');
    expect(resolveRoomStatus(resigned)).toMatchObject({ over: true, winner: 'p2', code: 'resign' });
    expect(applyRoomIntent(resigned, 'guest', { type: 'resign' }, 30000, 2100)).toBeNull(); // already over
    expect(applyRoomIntent(resigned, 'guest', { type: 'resign' }, 30000, 2100)).toBeNull();

    const offered = applyRoomIntent(resigned, 'guest', { type: 'rematch_offer' }, 30000, 2200)!;
    expect(offered.pendingRematch).toEqual({ from: 'p2' });
    expect(applyRoomIntent(offered, 'guest', { type: 'rematch_offer' }, 30000, 2300)).toBeNull();
  });

  it('accepts rematch, resets state/outcome/clock and updates gameStartedAt', () => {
    const snap = withGuest();
    const resigned = applyRoomIntent(snap, 'host', { type: 'resign' }, 30000, 2000)!;
    const offered = applyRoomIntent(resigned, 'guest', { type: 'rematch_offer' }, 30000, 2200)!;
    expect(applyRoomIntent(offered, 'guest', { type: 'respond_rematch', accept: true }, 30000, 2300)).toBeNull(); // requester can't
    const accepted = applyRoomIntent(offered, 'host', { type: 'respond_rematch', accept: true }, 25000, 3000)!;
    expect(accepted.outcome).toBeNull();
    expect(accepted.pendingRematch).toBeNull();
    expect(accepted.gameStartedAt).toBe(3000);
    expect(accepted.updatedAt).toBe(3000);
    expect(accepted.version).toBe(offered.version + 1);
    expect(accepted.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    expect((deserializeSnapshotState(accepted) as CaroState).moves).toHaveLength(0);
    expect(resolveRoomStatus(accepted).over).toBe(false);

    const offered2 = applyRoomIntent(resigned, 'guest', { type: 'rematch_offer' }, 30000, 4000)!;
    const declined = applyRoomIntent(offered2, 'host', { type: 'respond_rematch', accept: false }, 30000, 4100)!;
    expect(declined.pendingRematch).toBeNull();
    expect(declined.outcome).toEqual(resigned.outcome);
    expect(declined.version).toBe(offered2.version + 1);
  });
});

describe('Switch game, timeout & local helpers', () => {
  it('switches games for players, resetting state/outcome/pending and preserving shared settings', () => {
    const snap = withGuest();
    const moved = moveIntent(snap, 'host', { row: 7, col: 7 }, 30000, 2000)!;
    expect(applyRoomIntent(moved, 'spec', { type: 'switch_game', gameId: 'chess' }, 30000, 2500)).toBeNull();
    const switched = applyRoomIntent(moved, 'guest', { type: 'switch_game', gameId: 'chess' }, 18000, 3000)!;
    expect(switched.config.gameId).toBe('chess');
    expect(switched.config.turnSeconds).toBe(30);
    expect(switched.config.caroRule).toBe('freestyle');
    expect(switched.outcome).toBeNull();
    expect(switched.pendingUndo).toBeNull();
    expect(switched.pendingDraw).toBeNull();
    expect(switched.pendingRematch).toBeNull();
    expect(switched.gameStartedAt).toBe(3000);
    expect(switched.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    const chess = deserializeSnapshotState(switched) as ChessState;
    expect(chess.history).toHaveLength(0);
    expect(resolveRoomStatus(switched, chess).over).toBe(false);
    expect(switched.seats).toEqual({ p1: 'host', p2: 'guest' });

    const back = applyRoomIntent(
      switched,
      'host',
      { type: 'switch_game', gameId: 'caro', caroRule: 'blocked-ends', caroSize: 19, turnSeconds: 15 },
      30000,
      4000,
    )!;
    expect(back.config).toEqual({ gameId: 'caro', turnSeconds: 15, caroRule: 'blocked-ends', caroSize: 19 });
    expect((deserializeSnapshotState(back) as CaroState).size).toBe(19);
    expect(back.turnClock).toEqual({ durationMs: 15000, remainingMs: 15000 });
  });

  it('declares a timeout loss for the side to move and ignores further moves', () => {
    const snap = withGuest();
    const timedOut = applyTimeoutOutcome(snap, 0, 5000)!;
    expect(timedOut.outcome).toMatchObject({ type: 'timeout', winner: 'p2', at: 5000 });
    expect(timedOut.outcome!.reason).toContain('hết giờ');
    expect(timedOut.version).toBe(snap.version + 1);
    expect(resolveRoomStatus(timedOut)).toMatchObject({ over: true, winner: 'p2', code: 'timeout' });
    expect(applyTimeoutOutcome(timedOut, 0, 5100)).toBeNull();
    expect(moveIntent(timedOut, 'host', { row: 7, col: 7 })).toBeNull();

    // If it's P2's turn and they time out, P1 wins.
    const afterHost = moveIntent(snap, 'host', { row: 7, col: 7 }, 30000, 2000)!;
    const timedOut2 = applyTimeoutOutcome(afterHost, 0, 6000)!;
    expect(timedOut2.outcome).toMatchObject({ type: 'timeout', winner: 'p1' });
  });

  it('supports immediate local pass-and-play undo/draw/resign/rematch helpers', () => {
    const local = fresh({
      roomId: 'local',
      config: caroConfig,
      p1: 'local-p1',
      p2: 'local-p2',
      now: 1000,
    });
    expect(applyLocalUndo(local, 30000, 1100)).toBeNull(); // nothing to undo
    expect(applyLocalRematch(local, 1200)).toBeNull(); // game not over
    const moved = moveIntent(local, 'local-p1', { row: 7, col: 7 }, 25000, 1200)!;
    const undone = applyLocalUndo(moved, 20000, 1300)!;
    expect((deserializeSnapshotState(undone) as CaroState).moves).toHaveLength(0);
    expect(undone.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    expect(undone.version).toBe(moved.version + 1);

    const drawn = applyLocalDraw(moved, 20000, 1400)!;
    expect(drawn.outcome).toMatchObject({ type: 'draw', winner: null, at: 1400 });
    expect(resolveRoomStatus(drawn)).toMatchObject({ over: true, winner: 'draw' });
    expect(applyLocalDraw(drawn, 20000, 1500)).toBeNull();
    expect(applyLocalUndo(drawn, 20000, 1500)).toBeNull();

    const resigned = applyLocalResign(moved, 'p2', 20000, 1600)!;
    expect(resigned.outcome).toMatchObject({ type: 'resign', winner: 'p1', at: 1600 });
    expect(resolveRoomStatus(resigned)).toMatchObject({ over: true, winner: 'p1' });
    expect(applyLocalResign(resigned, 'p1', 20000, 1700)).toBeNull();

    const rematched = applyLocalRematch(resigned, 2000)!;
    expect(rematched.outcome).toBeNull();
    expect(rematched.gameStartedAt).toBe(2000);
    expect(rematched.turnClock).toEqual({ durationMs: 30000, remainingMs: 30000 });
    expect((deserializeSnapshotState(rematched) as CaroState).moves).toHaveLength(0);
    expect(rematched.version).toBe(resigned.version + 1);
  });
});

describe('Message parsers & snapshot acceptance', () => {
  it('validates intent and state messages', () => {
    expect(parseIntentMessage({ from: 'guest', intent: { type: 'hello' } })).toEqual({
      from: 'guest',
      intent: { type: 'hello' },
    });
    expect(parseIntentMessage({ from: 'guest', intent: { type: 'move', move: { row: 1, col: 2 } } })).not.toBeNull();
    expect(parseIntentMessage({ from: '', intent: { type: 'hello' } })).toBeNull();
    expect(parseIntentMessage({ from: 'guest', intent: { type: 'nope' } })).toBeNull();
    expect(parseIntentMessage({ from: 'guest', intent: { type: 'respond_undo', accept: 'yes' } })).toBeNull();
    expect(parseIntentMessage({ from: 'guest', intent: { type: 'switch_game', gameId: 'chess' } })).not.toBeNull();
    expect(parseIntentMessage({ from: 'guest', intent: { type: 'switch_game', gameId: 'chess', caroSize: 17 } })).toBeNull();
    expect(parseIntentMessage(null)).toBeNull();

    const snap = fresh();
    expect(parseStateMessage({ from: 'host', snapshot: snap })).toEqual({ from: 'host', snapshot: snap });
    expect(parseStateMessage({ from: '', snapshot: snap })).toBeNull();
    expect(parseStateMessage({ from: 'host', snapshot: { ...snap, version: '1' } })).toBeNull();
    expect(parseStateMessage({ from: 'host', snapshot: { ...snap, config: { ...snap.config, gameId: 'othello' } } })).toBeNull();
    expect(parseStateMessage({ from: 'host', snapshot: { ...snap, turnClock: null } })).toBeNull();
    expect(parseStateMessage('nope')).toBeNull();
  });

  it('accepts only snapshots from the current authority with a non-older version', () => {
    const v1 = fresh();
    const v2 = { ...v1, version: 2 };
    expect(shouldAcceptRemoteSnapshot(null, v1, 'host', 'host', 'abcde')).toBe(true);
    expect(shouldAcceptRemoteSnapshot(null, { ...v1, roomId: 'other' }, 'host', 'host', 'abcde')).toBe(false);
    expect(shouldAcceptRemoteSnapshot(null, v1, 'intruder', 'host', 'abcde')).toBe(false);
    expect(shouldAcceptRemoteSnapshot(v2, v1, 'host', 'host', 'abcde')).toBe(false); // older rejected
    expect(shouldAcceptRemoteSnapshot(v1, v2, 'host', 'host', 'abcde')).toBe(true); // newer accepted
    expect(shouldAcceptRemoteSnapshot(v1, v1, 'host', 'host', 'abcde')).toBe(true); // equal accepted (provisional host override)
    expect(shouldAcceptRemoteSnapshot(v1, { ...v1, version: 2 }, 'other', 'host', 'abcde')).toBe(false);
    expect(shouldAcceptRemoteSnapshot(v1, v2, 'anyone', null, 'abcde')).toBe(true); // authority unknown yet
  });
});
