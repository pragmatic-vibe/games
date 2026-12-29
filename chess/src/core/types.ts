import { normalizeTurnSeconds } from './timer';

/* ------------------------------------------------------------------ */
/* Identifiers & seats                                                 */
/* ------------------------------------------------------------------ */

export type GameId = 'caro' | 'chess';
export type PlayerSlot = 'p1' | 'p2';
export type PlayerRole = PlayerSlot | 'spectator';
export type RoomMode = 'online' | 'local';

export const GAME_IDS: readonly GameId[] = ['caro', 'chess'];
export const PLAYER_SLOTS: readonly PlayerSlot[] = ['p1', 'p2'];
export const TURN_SECONDS_OPTIONS = [0, 15, 30, 60] as const;
export type TurnSeconds = (typeof TURN_SECONDS_OPTIONS)[number];

export function isGameId(value: unknown): value is GameId {
  return value === 'caro' || value === 'chess';
}

export function otherSlot(player: PlayerSlot): PlayerSlot {
  return player === 'p1' ? 'p2' : 'p1';
}

/* ------------------------------------------------------------------ */
/* Game engine contract (plugin architecture)                          */
/* ------------------------------------------------------------------ */

export interface GameSeatMeta {
  label: string;
  symbol: string;
  /** Optional tone hint for UIs (e.g. stone / chess colour). */
  tone: 'dark' | 'light';
}

export interface GameMetadata {
  id: GameId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  seats: Record<PlayerSlot, GameSeatMeta>;
  rules: string[];
  /** Default turn countdown suggestion shown in the lobby. */
  defaultTurnSeconds: TurnSeconds;
}

export interface GameStatus {
  over: boolean;
  winner: PlayerSlot | 'draw' | null;
  reason: string;
  code: string;
}

/**
 * Every board game plugs into the room layer through this pure contract.
 * Engines never touch React, network or storage: snapshots go in, snapshots
 * (serializable JSON values) come out.
 */
export interface GameEngine<TState, TMove> {
  createInitialState(config: RoomConfig): TState;
  getTurn(state: TState): PlayerSlot;
  getLegalMoves(state: TState, player: PlayerSlot): TMove[];
  applyMove(state: TState, move: TMove, player: PlayerSlot): TState;
  getStatus(state: TState): GameStatus;
  undo(state: TState): TState | null;
  rematch(state: TState, config: RoomConfig): TState;
  historyLength(state: TState): number;
  serialize(state: TState): unknown;
  deserialize(raw: unknown, config: RoomConfig): TState | null;
}

/* ------------------------------------------------------------------ */
/* Caro rules                                                          */
/* ------------------------------------------------------------------ */

export const CARO_SIZES = [15, 19] as const;
export type CaroSize = (typeof CARO_SIZES)[number];
export type CaroRule = 'freestyle' | 'blocked-ends';

export const CARO_RULE_META: Record<CaroRule, { label: string; short: string; description: string }> = {
  freestyle: {
    label: 'Freestyle',
    short: 'Từ 5 quân trở lên',
    description: 'Nối được 5 quân trở lên (kể cả 6, 7 quân) theo hàng ngang, dọc hoặc chéo là thắng.',
  },
  'blocked-ends': {
    label: 'Chặn 2 đầu',
    short: 'Đúng 5 quân, hở 1 đầu',
    description:
      'Caro Việt: phải đúng 5 quân liên tiếp và không bị chặn cả hai đầu. Chuỗi 6+ quân hoặc bị chặn kín hai đầu sẽ không tính thắng.',
  },
};

export function isCaroRule(value: unknown): value is CaroRule {
  return value === 'freestyle' || value === 'blocked-ends';
}

export function isCaroSize(value: unknown): value is CaroSize {
  return value === 15 || value === 19;
}

/* ------------------------------------------------------------------ */
/* Room config & URL helpers                                           */
/* ------------------------------------------------------------------ */

export interface RoomConfig {
  gameId: GameId;
  /** 0 = unlimited. Otherwise seconds per turn. */
  turnSeconds: TurnSeconds;
  caroRule: CaroRule;
  caroSize: CaroSize;
}

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  gameId: 'caro',
  turnSeconds: 0,
  caroRule: 'freestyle',
  caroSize: 15,
};

export function normalizeRoomConfig(input: Partial<RoomConfig> | null | undefined): RoomConfig {
  const raw = input ?? {};
  return {
    gameId: isGameId(raw.gameId) ? raw.gameId : DEFAULT_ROOM_CONFIG.gameId,
    turnSeconds: normalizeTurnSeconds(raw.turnSeconds),
    caroRule: isCaroRule(raw.caroRule) ? raw.caroRule : DEFAULT_ROOM_CONFIG.caroRule,
    caroSize: isCaroSize(raw.caroSize) ? raw.caroSize : DEFAULT_ROOM_CONFIG.caroSize,
  };
}

export function parseRoomConfig(params: URLSearchParams): RoomConfig {
  return normalizeRoomConfig({
    gameId: (params.get('game') ?? undefined) as GameId | undefined,
    turnSeconds: params.get('turn') !== null ? Number(params.get('turn')) : undefined,
    caroRule: (params.get('rule') ?? undefined) as CaroRule | undefined,
    caroSize: params.get('size') !== null ? Number(params.get('size')) : undefined,
  } as Partial<RoomConfig>);
}

export interface RoomSearchOptions {
  roomId?: string | null;
  mode?: RoomMode;
}

export function buildRoomSearch(config: RoomConfig, options: RoomSearchOptions = {}): string {
  const params = new URLSearchParams();
  if (options.mode) params.set('mode', options.mode);
  if (options.roomId) params.set('id', options.roomId);
  params.set('game', config.gameId);
  params.set('rule', config.caroRule);
  params.set('size', String(config.caroSize));
  params.set('turn', String(config.turnSeconds));
  return params.toString();
}

export function buildInviteUrl(origin: string, roomId: string, config: RoomConfig): string {
  const base = origin.replace(/\/$/, '');
  return `${base}/room?${buildRoomSearch(config, { roomId })}`;
}

/* ------------------------------------------------------------------ */
/* Room snapshot & realtime messages                                   */
/* ------------------------------------------------------------------ */

export interface TurnClockSnapshot {
  durationMs: number;
  remainingMs: number;
}

export interface RoomOutcome {
  type: 'resign' | 'draw' | 'timeout';
  winner: PlayerSlot | null;
  reason: string;
  at: number;
}

export interface PendingUndo {
  id: string;
  from: PlayerSlot;
}

export interface PendingDraw {
  from: PlayerSlot;
}

export interface PendingRematch {
  from: PlayerSlot;
}

export interface RoomSeats {
  p1: string | null;
  p2: string | null;
}

export interface RoomSnapshot {
  roomId: string;
  config: RoomConfig;
  seats: RoomSeats;
  version: number;
  /** Engine-specific serialized state. */
  state: unknown;
  outcome: RoomOutcome | null;
  turnClock: TurnClockSnapshot;
  pendingUndo: PendingUndo | null;
  pendingDraw: PendingDraw | null;
  pendingRematch: PendingRematch | null;
  /** Changes on rematch / game switch so boards can reset local UI state. */
  gameStartedAt: number;
  updatedAt: number;
}

export type RoomIntent =
  | { type: 'hello' }
  | { type: 'request_state' }
  | { type: 'move'; move: unknown }
  | { type: 'undo_request' }
  | { type: 'respond_undo'; requestId: string; accept: boolean }
  | { type: 'draw_offer' }
  | { type: 'respond_draw'; accept: boolean }
  | { type: 'resign' }
  | { type: 'rematch_offer' }
  | { type: 'respond_rematch'; accept: boolean }
  | {
      type: 'switch_game';
      gameId: GameId;
      caroRule?: CaroRule;
      caroSize?: CaroSize;
      turnSeconds?: TurnSeconds;
    };

export type SyncEvent = 'state' | 'intent' | 'reaction' | 'hello' | 'request_state';

export interface Participant {
  clientId: string;
  joinedAt: number;
}

export interface ReactionPayload {
  id: string;
  from: string;
  emoji: string;
  text: string;
  at: number;
}

export interface StateMessage {
  from: string;
  snapshot: RoomSnapshot;
}

export interface IntentMessage {
  from: string;
  intent: RoomIntent;
}

export interface ReactionMessage {
  from: string;
  reaction: ReactionPayload;
}

/* ------------------------------------------------------------------ */
/* Runtime guards                                                      */
/* ------------------------------------------------------------------ */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isRoomConfig(value: unknown): value is RoomConfig {
  if (!isRecord(value)) return false;
  return (
    isGameId(value.gameId) &&
    normalizeTurnSeconds(value.turnSeconds) === value.turnSeconds &&
    isCaroRule(value.caroRule) &&
    isCaroSize(value.caroSize)
  );
}

function isTurnClock(value: unknown): value is TurnClockSnapshot {
  return (
    isRecord(value) &&
    typeof value.durationMs === 'number' &&
    Number.isFinite(value.durationMs) &&
    value.durationMs >= 0 &&
    typeof value.remainingMs === 'number' &&
    Number.isFinite(value.remainingMs) &&
    value.remainingMs >= 0
  );
}

function isRoomOutcome(value: unknown): value is RoomOutcome {
  if (!isRecord(value)) return false;
  return (
    (value.type === 'resign' || value.type === 'draw' || value.type === 'timeout') &&
    (value.winner === null || value.winner === 'p1' || value.winner === 'p2') &&
    typeof value.reason === 'string' &&
    typeof value.at === 'number' &&
    Number.isFinite(value.at)
  );
}

function isPendingUndo(value: unknown): value is PendingUndo {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    (value.from === 'p1' || value.from === 'p2')
  );
}

function isPendingPlayerAction(value: unknown): value is PendingDraw | PendingRematch {
  return isRecord(value) && (value.from === 'p1' || value.from === 'p2');
}

function isSeats(value: unknown): value is RoomSeats {
  if (!isRecord(value)) return false;
  const okSeat = (seat: unknown) => seat === null || (typeof seat === 'string' && seat.length > 0 && seat.length <= 120);
  return okSeat(value.p1) && okSeat(value.p2);
}

export function isRoomSnapshot(value: unknown): value is RoomSnapshot {
  if (!isRecord(value)) return false;
  if (typeof value.roomId !== 'string' || value.roomId.length === 0 || value.roomId.length > 24) return false;
  if (!isRoomConfig(value.config)) return false;
  if (!isSeats(value.seats)) return false;
  if (typeof value.version !== 'number' || !Number.isFinite(value.version) || value.version < 0) return false;
  if (!('state' in value) || value.state === undefined) return false;
  if (value.outcome !== null && !isRoomOutcome(value.outcome)) return false;
  if (!isTurnClock(value.turnClock)) return false;
  if (value.pendingUndo !== null && !isPendingUndo(value.pendingUndo)) return false;
  if (value.pendingDraw !== null && !isPendingPlayerAction(value.pendingDraw)) return false;
  if (value.pendingRematch !== null && !isPendingPlayerAction(value.pendingRematch)) return false;
  if (typeof value.gameStartedAt !== 'number' || !Number.isFinite(value.gameStartedAt)) return false;
  if (typeof value.updatedAt !== 'number' || !Number.isFinite(value.updatedAt)) return false;
  return true;
}

export function isRoomIntent(value: unknown): value is RoomIntent {
  if (!isRecord(value) || typeof value.type !== 'string') return false;
  switch (value.type) {
    case 'hello':
    case 'request_state':
    case 'undo_request':
    case 'draw_offer':
    case 'resign':
    case 'rematch_offer':
      return true;
    case 'move':
      return 'move' in value && value.move !== undefined;
    case 'respond_undo':
      return typeof value.requestId === 'string' && typeof value.accept === 'boolean';
    case 'respond_draw':
    case 'respond_rematch':
      return typeof value.accept === 'boolean';
    case 'switch_game':
      if (!isGameId(value.gameId)) return false;
      if (value.caroRule !== undefined && !isCaroRule(value.caroRule)) return false;
      if (value.caroSize !== undefined && !isCaroSize(value.caroSize)) return false;
      if (value.turnSeconds !== undefined && normalizeTurnSeconds(value.turnSeconds) !== value.turnSeconds) {
        return false;
      }
      return true;
    default:
      return false;
  }
}

export function isReactionPayload(value: unknown): value is ReactionPayload {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.from === 'string' &&
    typeof value.emoji === 'string' &&
    value.emoji.length > 0 &&
    value.emoji.length <= 8 &&
    typeof value.text === 'string' &&
    value.text.length <= 40 &&
    typeof value.at === 'number' &&
    Number.isFinite(value.at)
  );
}

export function seatOf(snapshot: Pick<RoomSnapshot, 'seats'> | null | undefined, clientId: string): PlayerRole {
  if (!snapshot || !clientId) return 'spectator';
  if (snapshot.seats.p1 === clientId) return 'p1';
  if (snapshot.seats.p2 === clientId) return 'p2';
  return 'spectator';
}
