import { getGameEngine, getGameMetadata } from './game-registry';
import { makeTurnClock } from './timer';
import {
  isGameId,
  isRecord,
  isRoomIntent,
  isRoomSnapshot,
  normalizeRoomConfig,
  otherSlot,
  seatOf,
  type GameStatus,
  type PlayerRole,
  type PlayerSlot,
  type RoomConfig,
  type RoomIntent,
  type RoomSnapshot,
} from './types';

type EngineState = unknown;

export interface InitialSnapshotInput {
  roomId: string;
  config: RoomConfig;
  p1: string;
  p2: string | null;
  now?: number;
}

/** Build the first authoritative snapshot for a room (host / local mode). */
export function createInitialSnapshot({ roomId, config, p1, p2, now = Date.now() }: InitialSnapshotInput): RoomSnapshot {
  const normalized = normalizeRoomConfig(config);
  const engine = getGameEngine(normalized.gameId);
  const state = engine.createInitialState(normalized);
  return {
    roomId,
    config: normalized,
    seats: { p1, p2 },
    version: 1,
    state: engine.serialize(state),
    outcome: null,
    turnClock: makeTurnClock(normalized.turnSeconds),
    pendingUndo: null,
    pendingDraw: null,
    pendingRematch: null,
    gameStartedAt: now,
    updatedAt: now,
  };
}

export function deserializeSnapshotState(snapshot: RoomSnapshot): EngineState | null {
  const engine = getGameEngine(snapshot.config.gameId);
  return engine.deserialize(snapshot.state, snapshot.config);
}

/** Engine result overridden by room-level outcome (resign / agreement / timeout). */
export function resolveRoomStatus(snapshot: RoomSnapshot, engineState?: EngineState | null): GameStatus {
  if (snapshot.outcome) {
    return {
      over: true,
      winner: snapshot.outcome.type === 'draw' ? 'draw' : snapshot.outcome.winner,
      reason: snapshot.outcome.reason,
      code: snapshot.outcome.type,
    };
  }
  const state = engineState !== undefined ? engineState : deserializeSnapshotState(snapshot);
  if (!state) return { over: false, winner: null, reason: '', code: 'invalid' };
  return getGameEngine(snapshot.config.gameId).getStatus(state);
}

function carryClock(current: RoomSnapshot, remainingNowMs: number): RoomSnapshot['turnClock'] {
  if (current.turnClock.durationMs <= 0) return { durationMs: 0, remainingMs: 0 };
  const max = current.turnClock.durationMs;
  const remaining = Number.isFinite(remainingNowMs) ? Math.max(0, Math.min(max, remainingNowMs)) : max;
  return { durationMs: max, remainingMs: remaining };
}

interface CommitOptions {
  resetClock?: boolean;
  config?: RoomConfig;
  gameStartedAt?: number;
}

function commit(
  current: RoomSnapshot,
  patch: Partial<RoomSnapshot>,
  options: CommitOptions,
  remainingNowMs: number,
  now: number,
): RoomSnapshot {
  const config = options.config ?? current.config;
  const resetClock = Boolean(options.resetClock);
  const turnClock = resetClock ? makeTurnClock(config.turnSeconds) : carryClock(current, remainingNowMs);
  return {
    ...current,
    ...patch,
    config,
    turnClock,
    gameStartedAt: options.gameStartedAt ?? current.gameStartedAt,
    version: current.version + 1,
    updatedAt: now,
  };
}

function stateOf(snapshot: RoomSnapshot): { state: EngineState; engine: ReturnType<typeof getGameEngine> } | null {
  const engine = getGameEngine(snapshot.config.gameId);
  const state = engine.deserialize(snapshot.state, snapshot.config);
  if (!state) return null;
  return { state, engine };
}

function roleLabel(snapshot: RoomSnapshot, role: PlayerRole): string {
  if (role === 'spectator') return 'Khán giả';
  return getGameMetadata(snapshot.config.gameId).seats[role].label;
}

function resignPatch(snapshot: RoomSnapshot, role: PlayerSlot, now: number): Partial<RoomSnapshot> {
  const winner = otherSlot(role);
  return {
    outcome: {
      type: 'resign',
      winner,
      reason: `${roleLabel(snapshot, role)} đã xin thua`,
      at: now,
    },
    pendingUndo: null,
    pendingDraw: null,
    pendingRematch: null,
  };
}

function freshGamePatch(
  config: RoomConfig,
  now: number,
): { patch: Partial<RoomSnapshot>; config: RoomConfig; gameStartedAt: number } {
  const normalized = normalizeRoomConfig(config);
  const engine = getGameEngine(normalized.gameId);
  const fresh = engine.createInitialState(normalized);
  return {
    config: normalized,
    gameStartedAt: now,
    patch: {
      config: normalized,
      state: engine.serialize(fresh),
      outcome: null,
      pendingUndo: null,
      pendingDraw: null,
      pendingRematch: null,
    },
  };
}

/**
 * Pure reducer for authoritative room updates.
 * Returns a new snapshot (version + 1) or null when the intent must be ignored.
 * `remainingNowMs` is the host's current turn-clock remainder before applying.
 */
export function applyRoomIntent(
  current: RoomSnapshot,
  from: string,
  intent: RoomIntent,
  remainingNowMs: number,
  now: number,
): RoomSnapshot | null {
  if (!isRoomSnapshot(current) || typeof from !== 'string' || !from) return null;
  if (!isRoomIntent(intent)) return null;

  // Anyone may announce themselves; the host seats the first newcomer as P2.
  if (intent.type === 'hello') {
    if (from === current.seats.p1 || from === current.seats.p2) return null;
    if (current.seats.p2 === null && from !== current.seats.p1) {
      return commit(current, { seats: { ...current.seats, p2: from } }, {}, remainingNowMs, now);
    }
    return null;
  }
  if (intent.type === 'request_state') return null;

  const role = seatOf(current, from);
  if (role === 'spectator') return null;
  const loaded = stateOf(current);
  if (!loaded) return null;
  const { state, engine } = loaded;
  const status = resolveRoomStatus(current, state);

  switch (intent.type) {
    case 'move': {
      if (status.over || current.pendingUndo) return null;
      if (role !== engine.getTurn(state)) return null;
      let nextState: EngineState;
      try {
        nextState = engine.applyMove(state, intent.move, role);
      } catch {
        return null;
      }
      const serialized = engine.serialize(nextState);
      // Reject anything that doesn't round-trip through the engine.
      if (engine.deserialize(serialized, current.config) === null) return null;
      return commit(
        current,
        {
          state: serialized,
          outcome: null,
          pendingUndo: null,
          pendingDraw: null,
          pendingRematch: null,
        },
        { resetClock: true },
        remainingNowMs,
        now,
      );
    }

    case 'undo_request': {
      if (status.over || current.pendingUndo) return null;
      if (engine.historyLength(state) === 0) return null;
      return commit(
        current,
        {
          pendingUndo: { id: `undo-${current.version + 1}-${role}`, from: role },
          pendingDraw: null,
        },
        {},
        remainingNowMs,
        now,
      );
    }

    case 'respond_undo': {
      const pending = current.pendingUndo;
      if (!pending || role === pending.from || intent.requestId !== pending.id) return null;
      if (!intent.accept) {
        return commit(current, { pendingUndo: null }, {}, remainingNowMs, now);
      }
      if (status.over) return null;
      const undone = engine.undo(state);
      if (!undone) return null;
      const serialized = engine.serialize(undone);
      if (engine.deserialize(serialized, current.config) === null) return null;
      return commit(
        current,
        {
          state: serialized,
          pendingUndo: null,
          pendingDraw: null,
          outcome: null,
        },
        { resetClock: true },
        remainingNowMs,
        now,
      );
    }

    case 'draw_offer': {
      if (status.over || current.pendingDraw || current.pendingUndo) return null;
      return commit(current, { pendingDraw: { from: role } }, {}, remainingNowMs, now);
    }

    case 'respond_draw': {
      const pending = current.pendingDraw;
      if (!pending || role === pending.from) return null;
      if (!intent.accept) {
        return commit(current, { pendingDraw: null }, {}, remainingNowMs, now);
      }
      if (status.over) return null;
      return commit(
        current,
        {
          outcome: { type: 'draw', winner: null, reason: 'Hai bên đồng ý hòa', at: now },
          pendingDraw: null,
          pendingUndo: null,
          pendingRematch: null,
        },
        {},
        remainingNowMs,
        now,
      );
    }

    case 'resign': {
      if (status.over) return null;
      return commit(current, resignPatch(current, role, now), {}, remainingNowMs, now);
    }

    case 'rematch_offer': {
      if (!status.over || current.pendingRematch) return null;
      return commit(current, { pendingRematch: { from: role } }, {}, remainingNowMs, now);
    }

    case 'respond_rematch': {
      const pending = current.pendingRematch;
      if (!status.over || !pending || role === pending.from) return null;
      if (!intent.accept) {
        return commit(current, { pendingRematch: null }, {}, remainingNowMs, now);
      }
      const fresh = freshGamePatch(current.config, now);
      return commit(
        current,
        { ...fresh.patch, pendingRematch: null },
        { config: fresh.config, gameStartedAt: fresh.gameStartedAt, resetClock: true },
        remainingNowMs,
        now,
      );
    }

    case 'switch_game': {
      if (!isGameId(intent.gameId)) return null;
      const nextConfig = normalizeRoomConfig({
        ...current.config,
        gameId: intent.gameId,
        ...(intent.caroRule !== undefined ? { caroRule: intent.caroRule } : {}),
        ...(intent.caroSize !== undefined ? { caroSize: intent.caroSize } : {}),
        ...(intent.turnSeconds !== undefined ? { turnSeconds: intent.turnSeconds } : {}),
      });
      const fresh = freshGamePatch(nextConfig, now);
      return commit(
        current,
        { ...fresh.patch, pendingRematch: null },
        { config: fresh.config, gameStartedAt: fresh.gameStartedAt, resetClock: true },
        remainingNowMs,
        now,
      );
    }

    default:
      return null;
  }
}

/** Host timer expired: the side to move loses on time. */
export function applyTimeoutOutcome(current: RoomSnapshot, remainingNowMs: number, now: number): RoomSnapshot | null {
  if (!isRoomSnapshot(current) || current.outcome) return null;
  const loaded = stateOf(current);
  if (!loaded) return null;
  const status = resolveRoomStatus(current, loaded.state);
  if (status.over) return null;
  const turn = loaded.engine.getTurn(loaded.state);
  const winner = otherSlot(turn);
  const meta = getGameMetadata(current.config.gameId);
  return commit(
    current,
    {
      outcome: {
        type: 'timeout',
        winner,
        reason: `${meta.seats[turn].label} hết giờ — ${meta.seats[winner].label} thắng!`,
        at: now,
      },
      pendingUndo: null,
      pendingDraw: null,
      pendingRematch: null,
    },
    {},
    remainingNowMs,
    now,
  );
}

/* ------------------------------------------------------------------ */
/* Local (pass & play) helpers                                         */
/* ------------------------------------------------------------------ */

export function applyLocalUndo(current: RoomSnapshot, remainingNowMs: number, now: number): RoomSnapshot | null {
  const loaded = stateOf(current);
  if (!loaded) return null;
  const status = resolveRoomStatus(current, loaded.state);
  if (status.over || loaded.engine.historyLength(loaded.state) === 0) return null;
  const prev = loaded.engine.undo(loaded.state);
  if (!prev) return null;
  return commit(
    current,
    { state: loaded.engine.serialize(prev), outcome: null, pendingUndo: null, pendingDraw: null },
    { resetClock: true },
    remainingNowMs,
    now,
  );
}

export function applyLocalDraw(current: RoomSnapshot, remainingNowMs: number, now: number): RoomSnapshot | null {
  const loaded = stateOf(current);
  if (!loaded) return null;
  if (resolveRoomStatus(current, loaded.state).over) return null;
  return commit(
    current,
    {
      outcome: { type: 'draw', winner: null, reason: 'Hai bên đồng ý hòa', at: now },
      pendingUndo: null,
      pendingDraw: null,
      pendingRematch: null,
    },
    {},
    remainingNowMs,
    now,
  );
}

export function applyLocalResign(
  current: RoomSnapshot,
  role: PlayerSlot,
  remainingNowMs: number,
  now: number,
): RoomSnapshot | null {
  const loaded = stateOf(current);
  if (!loaded) return null;
  if (resolveRoomStatus(current, loaded.state).over) return null;
  return commit(current, resignPatch(current, role, now), {}, remainingNowMs, now);
}

export function applyLocalRematch(current: RoomSnapshot, now: number): RoomSnapshot | null {
  const loaded = stateOf(current);
  if (!loaded) return null;
  if (!resolveRoomStatus(current, loaded.state).over) return null;
  const fresh = freshGamePatch(current.config, now);
  return commit(
    current,
    fresh.patch,
    { config: fresh.config, gameStartedAt: fresh.gameStartedAt, resetClock: true },
    0,
    now,
  );
}

/* ------------------------------------------------------------------ */
/* Realtime message guards                                             */
/* ------------------------------------------------------------------ */

export function parseIntentMessage(payload: unknown): { from: string; intent: RoomIntent } | null {
  if (!isRecord(payload)) return null;
  const from = typeof payload.from === 'string' ? payload.from : '';
  if (!from) return null;
  if (!isRoomIntent(payload.intent)) return null;
  return { from, intent: payload.intent };
}

export function parseStateMessage(payload: unknown): { from: string; snapshot: RoomSnapshot } | null {
  if (!isRecord(payload)) return null;
  const from = typeof payload.from === 'string' ? payload.from : '';
  if (!from) return null;
  if (!isRoomSnapshot(payload.snapshot)) return null;
  return { from, snapshot: payload.snapshot };
}

/** A guest only accepts snapshots from the current authority with a newer version. */
export function shouldAcceptRemoteSnapshot(
  current: RoomSnapshot | null,
  incoming: RoomSnapshot,
  senderId: string,
  authorityId: string | null,
  roomId: string,
): boolean {
  if (incoming.roomId !== roomId) return false;
  if (authorityId && senderId !== authorityId) return false;
  if (!current || current.roomId !== incoming.roomId) return true;
  // Equal versions are accepted too: a guest may have provisionally created a
  // local snapshot before Presence revealed the real host; the host's snapshot wins.
  return incoming.version >= current.version;
}
