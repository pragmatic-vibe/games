'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getGameEngine, getGamePlugin } from './game-registry';
import {
  applyLocalDraw,
  applyLocalRematch,
  applyLocalResign,
  applyLocalUndo,
  applyRoomIntent,
  applyTimeoutOutcome,
  createInitialSnapshot,
  parseIntentMessage,
  parseStateMessage,
  resolveRoomStatus,
  shouldAcceptRemoteSnapshot,
} from './room-logic';
import {
  createRoomSync,
  isSupabaseConfigured,
  pickHostId,
  sortParticipants,
  SYNC_KIND_LABEL,
  type RoomSync,
  type SyncKind,
  type SyncStatus,
} from './room-sync';
import { sfx } from './sound';
import { makeTurnClock, normalizeTurnSeconds, remainingOnClock } from './timer';
import {
  isReactionPayload,
  isRecord,
  isRoomSnapshot,
  normalizeRoomConfig,
  otherSlot,
  seatOf,
  type CaroRule,
  type CaroSize,
  type GameId,
  type GameStatus,
  type Participant,
  type PlayerRole,
  type PlayerSlot,
  type ReactionPayload,
  type RoomConfig,
  type RoomIntent,
  type RoomMode,
  type RoomSnapshot,
  type SyncEvent,
  type TurnClockSnapshot,
  type TurnSeconds,
} from './types';
import { uid } from './utils';

export type RoomSyncKind = 'local' | SyncKind;

export interface UseRoomOptions {
  /** Sanitized room code; ignored in local mode. */
  roomId: string;
  mode: RoomMode;
  clientId: string;
  initialConfig: RoomConfig;
}

export interface SwitchGameOverrides {
  caroRule?: CaroRule;
  caroSize?: CaroSize;
  turnSeconds?: TurnSeconds;
}

export interface RoomActions {
  move: (move: unknown) => boolean;
  requestUndo: () => void;
  respondUndo: (accept: boolean) => void;
  offerDraw: () => void;
  respondDraw: (accept: boolean) => void;
  resign: (localRole?: PlayerSlot) => void;
  offerRematch: () => void;
  respondRematch: (accept: boolean) => void;
  switchGame: (gameId: GameId, overrides?: SwitchGameOverrides) => void;
  localUndo: () => void;
  localDraw: () => void;
  react: (emoji: string, text: string) => void;
}

export interface RoomApi {
  ready: boolean;
  roomId: string;
  mode: RoomMode;
  syncKind: RoomSyncKind;
  syncKindLabel: string;
  syncStatus: SyncStatus;
  participants: Participant[];
  authorityId: string | null;
  isAuthority: boolean;
  snapshot: RoomSnapshot | null;
  config: RoomConfig;
  engine: ReturnType<typeof getGameEngine>;
  state: unknown | null;
  status: GameStatus;
  turn: PlayerSlot;
  historyLength: number;
  turnClock: TurnClockSnapshot;
  clock: { running: boolean; remainingMs: number; expired: boolean };
  myRole: PlayerRole;
  isLocal: boolean;
  pending: {
    undo: RoomSnapshot['pendingUndo'];
    draw: RoomSnapshot['pendingDraw'];
    rematch: RoomSnapshot['pendingRematch'];
  };
  reactions: ReactionPayload[];
  actions: RoomActions;
}

const SNAPSHOT_STORE_PREFIX = 'banco:snapshot:v1:';

function snapshotStorageKey(roomId: string): string {
  return `${SNAPSHOT_STORE_PREFIX}${roomId}`;
}

function loadStoredSnapshot(roomId: string): RoomSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(snapshotStorageKey(roomId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRoomSnapshot(parsed) || parsed.roomId !== roomId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveStoredSnapshot(roomId: string, snapshot: RoomSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(snapshotStorageKey(roomId), JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors (private mode / quota).
  }
}

export function useRoom({ roomId, mode, clientId, initialConfig }: UseRoomOptions): RoomApi {
  const isLocal = mode === 'local';
  const effectiveRoomId = isLocal ? 'local' : roomId;

  const initialConfigRef = useRef<RoomConfig>(initialConfig);
  initialConfigRef.current = initialConfig;

  // Local mode starts with an immediate in-memory snapshot (no network).
  const localInitialRef = useRef<RoomSnapshot | null>(null);
  if (isLocal && !localInitialRef.current) {
    localInitialRef.current = createInitialSnapshot({
      roomId: 'local',
      config: initialConfig,
      p1: 'local-p1',
      p2: 'local-p2',
      now: Date.now(),
    });
  }

  const [snapshot, setSnapshotState] = useState<RoomSnapshot | null>(() => localInitialRef.current);
  const snapshotRef = useRef<RoomSnapshot | null>(snapshot);
  const clockSyncedAtRef = useRef<number>(Date.now());

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isLocal ? 'connected' : 'connecting');
  const [syncKind, setSyncKind] = useState<RoomSyncKind>(
    isLocal ? 'local' : isSupabaseConfigured() ? 'supabase' : 'fallback',
  );
  const [clockNow, setClockNow] = useState<number>(() => Date.now());
  const [reactions, setReactions] = useState<ReactionPayload[]>([]);

  const clientIdRef = useRef(clientId);
  clientIdRef.current = clientId;
  const isLocalRef = useRef(isLocal);
  isLocalRef.current = isLocal;
  const syncRef = useRef<RoomSync | null>(null);
  const participantsRef = useRef<Participant[]>([]);
  const authorityIdRef = useRef<string | null>(null);
  const isAuthorityRef = useRef(isLocal);
  const handleMessageRef = useRef<(event: SyncEvent, payload: unknown) => void>(() => {});

  const reactionTimersRef = useRef<Map<string, number>>(new Map());
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const pendingTimersRef = useRef<number[]>([]);

  /* ------------------------------------------------------------------ */
  /* Derived authority & roles (from Presence)                           */
  /* ------------------------------------------------------------------ */

  const sortedParticipants = useMemo(() => sortParticipants(participants), [participants]);
  const authorityId = isLocal ? null : pickHostId(sortedParticipants);
  const isAuthority = isLocal ? true : authorityId === clientId;

  authorityIdRef.current = authorityId;
  isAuthorityRef.current = isAuthority;
  participantsRef.current = participants;

  const commit = useCallback(
    (next: RoomSnapshot, options: { persist?: boolean } = {}) => {
      snapshotRef.current = next;
      clockSyncedAtRef.current = Date.now();
      setSnapshotState(next);
      if (!isLocalRef.current && (options.persist ?? isAuthorityRef.current)) {
        saveStoredSnapshot(next.roomId, next);
      }
    },
    [],
  );

  /* ------------------------------------------------------------------ */
  /* Reactions                                                           */
  /* ------------------------------------------------------------------ */

  const pushReaction = useCallback((reaction: ReactionPayload) => {
    if (seenReactionIdsRef.current.has(reaction.id)) return;
    seenReactionIdsRef.current.add(reaction.id);
    setReactions((list) => [...list.slice(-11), reaction]);
    const timer = window.setTimeout(() => {
      setReactions((list) => list.filter((item) => item.id !== reaction.id));
      reactionTimersRef.current.delete(reaction.id);
      // Keep recent ids long enough to dedupe cross-transport duplicates.
      if (seenReactionIdsRef.current.size > 120) seenReactionIdsRef.current.clear();
    }, 2600);
    reactionTimersRef.current.set(reaction.id, timer);
  }, []);

  useEffect(() => {
    const timers = reactionTimersRef.current;
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
      for (const timer of pendingTimersRef.current) window.clearTimeout(timer);
      pendingTimersRef.current = [];
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Authority bootstrapping & persistence (online)                      */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (isLocal || !isAuthority) return;
    if (snapshotRef.current) return;

    const stored = loadStoredSnapshot(effectiveRoomId);
    if (stored) {
      const engine = getGameEngine(stored.config.gameId);
      if (engine.deserialize(stored.state, stored.config) !== null) {
        const seats = { ...stored.seats };
        // Keep the restored snapshot; make sure this client owns a seat if it
        // was somehow only an authority spectator before reload.
        if (!seats.p1 && !seats.p2) seats.p1 = clientId;
        const restored = { ...stored, seats, updatedAt: Date.now() };
        commit(restored, { persist: true });
        return;
      }
    }

    const initial = createInitialSnapshot({
      roomId: effectiveRoomId,
      config: initialConfigRef.current,
      p1: clientId,
      p2: null,
      now: Date.now(),
    });
    commit(initial, { persist: true });
  }, [isLocal, isAuthority, effectiveRoomId, clientId, commit]);

  /* ------------------------------------------------------------------ */
  /* Guest handshake (hello / request_state retries)                     */
  /* ------------------------------------------------------------------ */

  const seatP1 = snapshot?.seats.p1 ?? null;
  const seatP2 = snapshot?.seats.p2 ?? null;
  const isMember = Boolean(snapshot && (seatP1 === clientId || seatP2 === clientId));
  const p2Open = snapshot ? seatP2 === null : true;

  useEffect(() => {
    if (isLocal || isAuthority || syncStatus !== 'connected' || !authorityId) return;
    const sync = syncRef.current;
    if (!sync) return;
    void sync.send('hello', { from: clientId });
    void sync.send('request_state', { from: clientId });
  }, [isLocal, isAuthority, authorityId, syncStatus, clientId]);

  useEffect(() => {
    if (isLocal || isAuthority || syncStatus !== 'connected' || !authorityId) return;
    const needsSeat = !snapshot || (!isMember && p2Open);
    if (!needsSeat) return;
    const sync = syncRef.current;
    if (!sync) return;
    const ask = () => {
      void sync.send('hello', { from: clientId });
      void sync.send('request_state', { from: clientId });
    };
    ask();
    const timer = window.setInterval(ask, 1300);
    return () => window.clearInterval(timer);
  }, [isLocal, isAuthority, syncStatus, authorityId, clientId, snapshot, isMember, p2Open]);

  /* ------------------------------------------------------------------ */
  /* Transport lifecycle                                                 */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (isLocal) return;
    const sync = createRoomSync(effectiveRoomId, clientId);
    syncRef.current = sync;
    setSyncKind(sync.kind);

    const unsubMessage = sync.onMessage((event, payload) => {
      handleMessageRef.current(event, payload);
    });
    const unsubPresence = sync.onPresence((list) => {
      setParticipants(list);
      participantsRef.current = list;
    });
    const unsubStatus = sync.onStatus((next) => {
      setSyncStatus(next);
    });

    setSyncStatus(sync.getStatus());
    sync.trackPresence({ name: 'player' });
    sync.connect();

    return () => {
      unsubMessage();
      unsubPresence();
      unsubStatus();
      sync.disconnect();
      if (syncRef.current === sync) syncRef.current = null;
    };
  }, [isLocal, effectiveRoomId, clientId]);

  /* ------------------------------------------------------------------ */
  /* Host: broadcast snapshots                                           */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (isLocal || !isAuthority || !snapshot || syncStatus !== 'connected') return;
    void syncRef.current?.send('state', { from: clientId, snapshot });
  }, [isLocal, isAuthority, snapshot, syncStatus, clientId]);

  /* ------------------------------------------------------------------ */
  /* Incoming messages (host reducer + guest state sync + reactions)     */
  /* ------------------------------------------------------------------ */

  const handleMessage = useCallback(
    (event: SyncEvent, payload: unknown) => {
      /* -------- reactions (everyone) -------- */
      if (event === 'reaction') {
        if (!isRecord(payload)) return;
        const reaction = payload.reaction;
        if (!isReactionPayload(reaction)) return;
        if (typeof payload.from === 'string' && payload.from !== reaction.from) return;
        pushReaction(reaction);
        return;
      }

      /* -------- state snapshots (guests) -------- */
      if (event === 'state') {
        if (isAuthorityRef.current) return;
        const parsed = parseStateMessage(payload);
        if (!parsed) return;
        const incoming = parsed.snapshot;
        if (incoming.roomId !== effectiveRoomId) return;
        const current = snapshotRef.current;
        if (
          !shouldAcceptRemoteSnapshot(current, incoming, parsed.from, authorityIdRef.current, effectiveRoomId)
        ) {
          return;
        }
        const engine = getGameEngine(incoming.config.gameId);
        if (engine.deserialize(incoming.state, incoming.config) === null) return;
        snapshotRef.current = incoming;
        clockSyncedAtRef.current = Date.now();
        setSnapshotState(incoming);
        return;
      }

      /* -------- everything else is host-only -------- */
      if (!isAuthorityRef.current) return;
      const current = snapshotRef.current;
      if (!current) return;
      const sync = syncRef.current;

      const replyState = () => {
        void sync?.send('state', { from: clientIdRef.current, snapshot: current });
      };

      if (event === 'request_state') {
        replyState();
        return;
      }

      if (event === 'hello') {
        const from = isRecord(payload) && typeof payload.from === 'string' ? payload.from : '';
        if (!from) return;
        const now = Date.now();
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const next = applyRoomIntent(current, from, { type: 'hello' }, remaining, now);
        if (next) commit(next);
        else replyState();
        return;
      }

      if (event === 'intent') {
        const parsed = parseIntentMessage(payload);
        if (!parsed) return;
        if (parsed.intent.type === 'request_state') {
          replyState();
          return;
        }
        if (parsed.intent.type === 'hello') {
          const now = Date.now();
          const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
          const next = applyRoomIntent(current, parsed.from, { type: 'hello' }, remaining, now);
          if (next) commit(next);
          else replyState();
          return;
        }
        const now = Date.now();
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const next = applyRoomIntent(current, parsed.from, parsed.intent, remaining, now);
        if (next) commit(next);
      }
    },
    [commit, effectiveRoomId, pushReaction],
  );
  handleMessageRef.current = handleMessage;

  /* ------------------------------------------------------------------ */
  /* Derived game state                                                  */
  /* ------------------------------------------------------------------ */

  const config = snapshot?.config ?? normalizeRoomConfig(initialConfigRef.current);
  const plugin = getGamePlugin(config.gameId);

  const engineState = useMemo(() => {
    if (!snapshot) return null;
    return plugin.engine.deserialize(snapshot.state, snapshot.config);
  }, [snapshot, plugin]);

  const status = useMemo<GameStatus>(() => {
    if (!snapshot) return { over: false, winner: null, reason: '', code: 'idle' };
    return resolveRoomStatus(snapshot, engineState);
  }, [snapshot, engineState]);

  const turn: PlayerSlot = useMemo(() => {
    if (!engineState) return 'p1';
    try {
      return plugin.engine.getTurn(engineState);
    } catch {
      return 'p1';
    }
  }, [engineState, plugin]);

  const historyLength = useMemo(() => {
    if (!engineState) return 0;
    try {
      return plugin.engine.historyLength(engineState);
    } catch {
      return 0;
    }
  }, [engineState, plugin]);

  const turnClock = snapshot?.turnClock ?? makeTurnClock(config.turnSeconds);
  const clockRunning = turnClock.durationMs > 0;
  const clockRemainingMs = snapshot ? remainingOnClock(turnClock, clockSyncedAtRef.current, clockNow) : 0;
  const clockExpired = Boolean(snapshot && clockRunning && !status.over && clockRemainingMs <= 0);

  const myRole: PlayerRole = isLocal ? 'p1' : seatOf(snapshot, clientId);

  /* ------------------------------------------------------------------ */
  /* Local clock tick + timeout                                          */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isLocal && !(isAuthority && syncStatus === 'connected')) return;
    if (!snapshot || status.over || !clockRunning || !clockExpired) return;
    const now = Date.now();
    const remaining = isLocal ? 0 : remainingOnClock(snapshot.turnClock, clockSyncedAtRef.current, now);
    const next = applyTimeoutOutcome(snapshotRef.current ?? snapshot, remaining, now);
    if (next) commit(next);
  }, [isLocal, isAuthority, syncStatus, snapshot, status.over, clockRunning, clockExpired, commit]);

  /* ------------------------------------------------------------------ */
  /* Actions                                                             */
  /* ------------------------------------------------------------------ */

  // Keep latest role accessible without making callbacks depend on every render.
  const myRoleRef = useRef<PlayerRole>(myRole);
  myRoleRef.current = myRole;


  const dispatchIntent = useCallback(
    (intent: RoomIntent) => {
      const current = snapshotRef.current;
      if (!current || isLocalRef.current) return;
      const now = Date.now();
      if (isAuthorityRef.current) {
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const next = applyRoomIntent(current, clientIdRef.current, intent, remaining, now);
        if (next) commit(next);
      } else {
        void syncRef.current?.send('intent', { from: clientIdRef.current, intent });
      }
    },
    [commit],
  );

  const move = useCallback(
    (rawMove: unknown): boolean => {
      const current = snapshotRef.current;
      if (!current) return false;
      const now = Date.now();
      const engine = getGameEngine(current.config.gameId);
      const state = engine.deserialize(current.state, current.config);
      if (!state) return false;

      if (isLocalRef.current) {
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const fromSeat = engine.getTurn(state) === 'p1' ? current.seats.p1 : current.seats.p2;
        if (!fromSeat) return false;
        const next = applyRoomIntent(current, fromSeat, { type: 'move', move: rawMove }, remaining, now);
        if (!next) return false;
        commit(next);
        return true;
      }

      if (isAuthorityRef.current) {
        const from = clientIdRef.current;
        const role = seatOf(current, from);
        if (role === 'spectator') return false;
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const next = applyRoomIntent(current, from, { type: 'move', move: rawMove }, remaining, now);
        if (!next) return false;
        commit(next);
        return true;
      }

      if (myRoleRef.current === 'spectator') return false;
      void syncRef.current?.send('intent', { from: clientIdRef.current, intent: { type: 'move', move: rawMove } });
      return true;
    },
    [commit],
  );

  const handleLocalUndo = useCallback((): boolean => {
    const current = snapshotRef.current;
    if (!current || !isLocalRef.current) return false;
    const now = Date.now();
    const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
    const next = applyLocalUndo(current, remaining, now);
    if (!next) return false;
    commit(next);
    return true;
  }, [commit]);

  const handleLocalDraw = useCallback((): boolean => {
    const current = snapshotRef.current;
    if (!current || !isLocalRef.current) return false;
    const now = Date.now();
    const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
    const next = applyLocalDraw(current, remaining, now);
    if (!next) return false;
    commit(next);
    return true;
  }, [commit]);

  const requestUndo = useCallback(() => {
    if (isLocalRef.current) {
      handleLocalUndo();
      return;
    }
    dispatchIntent({ type: 'undo_request' });
  }, [dispatchIntent, handleLocalUndo]);

  const respondUndo = useCallback(
    (accept: boolean) => {
      const current = snapshotRef.current;
      const pending = current?.pendingUndo;
      if (!pending) return;
      dispatchIntent({ type: 'respond_undo', requestId: pending.id, accept });
    },
    [dispatchIntent],
  );

  const offerDraw = useCallback(() => {
    if (isLocalRef.current) {
      handleLocalDraw();
      return;
    }
    dispatchIntent({ type: 'draw_offer' });
  }, [dispatchIntent, handleLocalDraw]);

  const respondDraw = useCallback(
    (accept: boolean) => {
      dispatchIntent({ type: 'respond_draw', accept });
    },
    [dispatchIntent],
  );

  const resign = useCallback(
    (localRole?: PlayerSlot) => {
      const current = snapshotRef.current;
      if (!current) return;
      if (isLocalRef.current) {
        const now = Date.now();
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const next = applyLocalResign(current, localRole ?? 'p1', remaining, now);
        if (next) commit(next);
        return;
      }
      dispatchIntent({ type: 'resign' });
    },
    [commit, dispatchIntent],
  );

  const offerRematch = useCallback(() => {
    const current = snapshotRef.current;
    if (!current) return;
    if (isLocalRef.current) {
      const next = applyLocalRematch(current, Date.now());
      if (next) commit(next);
      return;
    }
    dispatchIntent({ type: 'rematch_offer' });
  }, [commit, dispatchIntent]);

  const respondRematch = useCallback(
    (accept: boolean) => {
      dispatchIntent({ type: 'respond_rematch', accept });
    },
    [dispatchIntent],
  );

  const switchGame = useCallback(
    (gameId: GameId, overrides?: SwitchGameOverrides) => {
      const intent: RoomIntent = {
        type: 'switch_game',
        gameId,
        ...(overrides?.caroRule !== undefined ? { caroRule: overrides.caroRule } : {}),
        ...(overrides?.caroSize !== undefined ? { caroSize: overrides.caroSize } : {}),
        ...(overrides?.turnSeconds !== undefined
          ? { turnSeconds: normalizeTurnSeconds(overrides.turnSeconds) }
          : {}),
      };
      const current = snapshotRef.current;
      if (!current) return;
      if (isLocalRef.current) {
        const now = Date.now();
        const remaining = remainingOnClock(current.turnClock, clockSyncedAtRef.current, now);
        const fromSeat = current.seats.p1 ?? 'local-p1';
        const next = applyRoomIntent(current, fromSeat, intent, remaining, now);
        if (next) commit(next);
        return;
      }
      dispatchIntent(intent);
    },
    [commit, dispatchIntent],
  );

  const react = useCallback(
    (emoji: string, text: string) => {
      const from = isLocalRef.current ? 'local' : clientIdRef.current;
      const reaction: ReactionPayload = {
        id: uid('react'),
        from,
        emoji: emoji.slice(0, 8),
        text: text.slice(0, 40),
        at: Date.now(),
      };
      pushReaction(reaction);
      if (!isLocalRef.current) {
        void syncRef.current?.send('reaction', { from, reaction });
      }
    },
    [pushReaction],
  );

  /* ------------------------------------------------------------------ */
  /* Sound effects driven by snapshot transitions                        */
  /* ------------------------------------------------------------------ */

  const prevSoundRef = useRef<{
    snapshot: RoomSnapshot;
    engineState: unknown;
    status: GameStatus;
  } | null>(null);

  useEffect(() => {
    if (!snapshot || !engineState) return;
    const current = { snapshot, engineState, status };
    const prev = prevSoundRef.current;
    prevSoundRef.current = current;
    if (!prev) return;
    if (prev.snapshot.roomId !== snapshot.roomId) return;
    if (snapshot.version <= prev.snapshot.version) return;

    const sameGame = prev.snapshot.config.gameId === snapshot.config.gameId;
    const sameGameSession = snapshot.gameStartedAt === prev.snapshot.gameStartedAt;

    if (!sameGame || !sameGameSession) {
      sfx.place();
      return;
    }

    const engine = getGameEngine(snapshot.config.gameId);
    let prevLen = 0;
    let nextLen = 0;
    try {
      prevLen = engine.historyLength(prev.engineState);
      nextLen = engine.historyLength(engineState);
    } catch {
      return;
    }

    if (nextLen === prevLen + 1) {
      const chessLike = engineState as { history?: Array<{ captured?: string }>; inCheck?: boolean };
      const captured =
        snapshot.config.gameId === 'chess' &&
        Array.isArray(chessLike.history) &&
        Boolean(chessLike.history[chessLike.history.length - 1]?.captured);
      if (captured) sfx.capture();
      else sfx.place();

      if (!status.over) {
        if (snapshot.config.gameId === 'chess' && chessLike.inCheck) {
          const timer = window.setTimeout(() => sfx.check(), 110);
          pendingTimersRef.current.push(timer);
        }
      } else if (status.winner === 'draw') {
        const timer = window.setTimeout(() => sfx.draw(), 140);
        pendingTimersRef.current.push(timer);
      } else {
        const timer = window.setTimeout(() => sfx.win(), 160);
        pendingTimersRef.current.push(timer);
      }
      return;
    }

    if (nextLen < prevLen) {
      sfx.click();
      return;
    }

    if (!prev.status.over && status.over) {
      if (status.winner === 'draw') {
        const timer = window.setTimeout(() => sfx.draw(), 120);
        pendingTimersRef.current.push(timer);
      } else {
        const timer = window.setTimeout(() => sfx.win(), 120);
        pendingTimersRef.current.push(timer);
      }
    }
  }, [snapshot, engineState, status]);

  /* ------------------------------------------------------------------ */
  /* Public API                                                          */
  /* ------------------------------------------------------------------ */

  const actions = useMemo<RoomActions>(
    () => ({
      move,
      requestUndo,
      respondUndo,
      offerDraw,
      respondDraw,
      resign,
      offerRematch,
      respondRematch,
      switchGame,
      localUndo: () => {
        handleLocalUndo();
      },
      localDraw: () => {
        handleLocalDraw();
      },
      react,
    }),
    [
      move,
      requestUndo,
      respondUndo,
      offerDraw,
      respondDraw,
      resign,
      offerRematch,
      respondRematch,
      switchGame,
      handleLocalUndo,
      handleLocalDraw,
      react,
    ],
  );

  const syncKindLabel = isLocal ? 'Chơi chung một máy' : SYNC_KIND_LABEL[syncKind as SyncKind];

  return {
    ready: Boolean(snapshot && engineState),
    roomId: effectiveRoomId,
    mode,
    syncKind,
    syncKindLabel,
    syncStatus: isLocal ? 'connected' : syncStatus,
    participants,
    authorityId,
    isAuthority,
    snapshot,
    config,
    engine: plugin.engine,
    state: engineState,
    status,
    turn,
    historyLength,
    turnClock,
    clock: { running: clockRunning, remainingMs: clockRemainingMs, expired: clockExpired },
    myRole,
    isLocal,
    pending: {
      undo: snapshot?.pendingUndo ?? null,
      draw: snapshot?.pendingDraw ?? null,
      rematch: snapshot?.pendingRematch ?? null,
    },
    reactions,
    actions,
  };
}

export { otherSlot };
