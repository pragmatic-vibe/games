import { generateChallenge, ShuffleBag } from './challenges';
import { pickPunishment } from './punishments';
import {
  CHALLENGE_IDS,
  CHALLENGE_MODES,
  FUSE_PRESETS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_PLAYERS,
  START_HEARTS,
  type BombState,
  type ChallengeInstance,
  type ChallengeMode,
  type ExplosionInfo,
  type FusePresetId,
  type GamePhase,
  type Intent,
  type IntentEnvelope,
  type Player,
  type RoomSettings,
  type RoomState,
} from './types';

type Rng = () => number;

export const DEFAULT_SETTINGS: RoomSettings = {
  fusePreset: 'medium',
  challengeMode: 'mixed',
  punishmentsEnabled: true,
};

const PHASES: GamePhase[] = ['lobby', 'playing', 'exploded', 'gameover'];

function bump(state: RoomState, patch: Partial<RoomState>, now: number): RoomState {
  return { ...state, ...patch, rev: state.rev + 1, updatedAt: now };
}

function sanitizeName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim();
  return cleaned || 'Người chơi';
}

function sanitizeAvatar(raw: string): string {
  const cleaned = raw.trim();
  const chars = Array.from(cleaned);
  return chars.length >= 1 && chars.length <= 4 ? cleaned : '🐸';
}

function randomToken(): string {
  return Math.random().toString(36).slice(2, 7);
}

export function fuseMsForPreset(preset: FusePresetId, rng: Rng = Math.random): number {
  const { minMs, maxMs } = FUSE_PRESETS[preset];
  const raw = minMs + rng() * (maxMs - minMs);
  return Math.min(maxMs, Math.max(minMs, Math.round(raw / 250) * 250));
}

export function bombIntensity(bomb: Pick<BombState, 'startedAt' | 'fuseMs'>, now: number): number {
  if (!Number.isFinite(bomb.fuseMs) || bomb.fuseMs <= 0) return 1;
  const progress = (now - bomb.startedAt) / bomb.fuseMs;
  return Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
}

/* ------------------------------------------------------------------ */
/* Lobby & player management                                           */
/* ------------------------------------------------------------------ */

export function createLobbyState(
  roomId: string,
  hostId: string,
  hostName: string,
  hostAvatar: string,
  now: number = Date.now(),
): RoomState {
  const host: Player = {
    id: hostId,
    name: sanitizeName(hostName),
    avatar: sanitizeAvatar(hostAvatar),
    hearts: START_HEARTS,
    alive: true,
    isHost: true,
    spectator: false,
    joinedAt: now,
  };
  return {
    roomId,
    hostId,
    phase: 'lobby',
    settings: { ...DEFAULT_SETTINGS },
    players: [host],
    game: null,
    explosion: null,
    winnerId: null,
    roundCounter: 0,
    rev: 1,
    updatedAt: now,
  };
}

export interface JoinResult {
  state: RoomState;
  joined: boolean;
  reason?: 'full';
}

/**
 * Host-side reducer for a join request. Works for lobby joins as well as
 * mid-game spectators (who get promoted automatically on the next new game).
 */
export function joinPlayer(
  state: RoomState,
  input: { id: string; name: string; avatar: string },
  now: number = Date.now(),
): JoinResult {
  const id = input.id.trim();
  if (!id) return { state, joined: false };
  const name = sanitizeName(input.name);
  const avatar = sanitizeAvatar(input.avatar);
  const existing = state.players.find((player) => player.id === id);
  if (existing) {
    if (existing.name === name && existing.avatar === avatar) {
      return { state, joined: true };
    }
    const players = state.players.map((player) =>
      player.id === id ? { ...player, name, avatar } : player,
    );
    return { state: bump(state, { players }, now), joined: true };
  }
  if (state.players.length >= MAX_PLAYERS) {
    return { state, joined: false, reason: 'full' };
  }
  const spectating = state.phase === 'playing' || state.phase === 'exploded';
  const player: Player = {
    id,
    name,
    avatar,
    hearts: spectating ? 0 : START_HEARTS,
    alive: !spectating,
    isHost: id === state.hostId,
    spectator: spectating,
    joinedAt: now,
  };
  return { state: bump(state, { players: [...state.players, player] }, now), joined: true };
}

export function updateSettings(
  state: RoomState,
  hostId: string,
  partial: Partial<RoomSettings>,
  now: number = Date.now(),
): RoomState {
  if (hostId !== state.hostId || state.phase !== 'lobby') return state;
  const next: RoomSettings = { ...state.settings };
  if (partial.fusePreset && partial.fusePreset in FUSE_PRESETS) next.fusePreset = partial.fusePreset;
  if (partial.challengeMode && partial.challengeMode in CHALLENGE_MODES) next.challengeMode = partial.challengeMode;
  if (typeof partial.punishmentsEnabled === 'boolean') next.punishmentsEnabled = partial.punishmentsEnabled;
  if (
    next.fusePreset === state.settings.fusePreset &&
    next.challengeMode === state.settings.challengeMode &&
    next.punishmentsEnabled === state.settings.punishmentsEnabled
  ) {
    return state;
  }
  return bump(state, { settings: next }, now);
}

export function removePlayer(state: RoomState, hostId: string, targetId: string, now: number = Date.now()): RoomState {
  if (hostId !== state.hostId || state.phase !== 'lobby') return state;
  if (targetId === state.hostId || !state.players.some((player) => player.id === targetId)) return state;
  return bump(state, { players: state.players.filter((player) => player.id !== targetId) }, now);
}

/* ------------------------------------------------------------------ */
/* Round lifecycle                                                     */
/* ------------------------------------------------------------------ */

function nextAliveId(players: Player[], afterId: string | null): string | null {
  const alive = players.filter((player) => player.alive && !player.spectator);
  if (alive.length === 0) return null;
  if (!afterId) return alive[0].id;
  const index = players.findIndex((player) => player.id === afterId);
  if (index < 0) return alive[0].id;
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(index + offset) % players.length];
    if (candidate.alive && !candidate.spectator && candidate.id !== afterId) return candidate.id;
  }
  return alive[0]?.id ?? null;
}

function nextAliveIdAllowSelf(players: Player[], afterId: string | null): string | null {
  const alive = players.filter((player) => player.alive && !player.spectator);
  if (alive.length === 0) return null;
  if (!afterId) return alive[0].id;
  const index = players.findIndex((player) => player.id === afterId);
  if (index < 0) return alive[0].id;
  for (let offset = 0; offset < players.length; offset++) {
    const candidate = players[(index + offset) % players.length];
    if (candidate.alive && !candidate.spectator) return candidate.id;
  }
  return alive[0]?.id ?? null;
}

function startRound(
  state: RoomState,
  holderId: string,
  bag: ShuffleBag,
  now: number,
  rng: Rng,
  roundNumber: number,
): RoomState {
  bag.setMode(state.settings.challengeMode);
  const type = bag.next();
  const challenge: ChallengeInstance = generateChallenge(type, rng);
  const fuseMs = fuseMsForPreset(state.settings.fusePreset, rng);
  const game: BombState = {
    roundId: `${state.roomId}-r${roundNumber}-${randomToken()}`,
    roundNumber,
    holderId,
    startedAt: now,
    fuseMs,
    passCount: 0,
    challenge,
  };
  return bump(
    state,
    {
      phase: 'playing',
      game,
      explosion: null,
      winnerId: null,
      roundCounter: roundNumber,
    },
    now,
  );
}

/** Host starts a brand new game (from lobby or gameover): resets every connected player. */
export function startNewGame(
  state: RoomState,
  hostId: string,
  bag: ShuffleBag,
  now: number = Date.now(),
  rng: Rng = Math.random,
): RoomState {
  if (hostId !== state.hostId) return state;
  if (state.phase !== 'lobby' && state.phase !== 'gameover') return state;
  const players = state.players.map((player) => ({
    ...player,
    hearts: START_HEARTS,
    alive: true,
    spectator: false,
  }));
  if (players.length < MIN_PLAYERS) return state;
  bag.reset();
  bag.setMode(state.settings.challengeMode);
  const alive = players.filter((player) => player.alive);
  const startingHolder = alive[Math.min(alive.length - 1, Math.floor(rng() * alive.length))];
  const prepared = bump(state, { players, game: null, explosion: null, winnerId: null, roundCounter: 0 }, now);
  return startRound(prepared, startingHolder.id, bag, now, rng, 1);
}

export interface PassInput {
  holderId: string;
  challengeId: string;
  targetId?: string;
}

/**
 * Host-side reducer for a pass. Only the current holder can pass, only for the
 * currently displayed challenge, and the fuse keeps burning.
 */
export function passBomb(
  state: RoomState,
  input: PassInput,
  bag: ShuffleBag,
  now: number = Date.now(),
  rng: Rng = Math.random,
): RoomState {
  if (state.phase !== 'playing' || !state.game) return state;
  const game = state.game;
  if (input.holderId !== game.holderId) return state;
  if (input.challengeId !== game.challenge.id) return state;

  const alive = state.players.filter((player) => player.alive && !player.spectator);
  if (alive.length < 2) return state;

  let nextHolderId: string | null;
  if (input.targetId !== undefined) {
    const target = state.players.find((player) => player.id === input.targetId);
    if (!target || !target.alive || target.spectator || target.id === input.holderId) return state;
    nextHolderId = target.id;
  } else {
    nextHolderId = nextAliveId(state.players, input.holderId);
  }
  if (!nextHolderId) return state;

  bag.setMode(state.settings.challengeMode);
  const nextChallenge = generateChallenge(bag.next(), rng);
  const nextGame: BombState = {
    ...game,
    holderId: nextHolderId,
    passCount: game.passCount + 1,
    challenge: nextChallenge,
  };
  return bump(state, { game: nextGame }, now);
}

/** Host timer fires: current holder loses a heart and the punishment card is drawn. */
export function explodeBomb(
  state: RoomState,
  now: number = Date.now(),
  rng: Rng = Math.random,
  avoidPunishmentId?: string | null,
): RoomState {
  if (state.phase !== 'playing' || !state.game) return state;
  const game = state.game;
  const holder = state.players.find((player) => player.id === game.holderId);
  if (!holder) return state;

  const heartsLeft = Math.max(0, holder.hearts - 1);
  const eliminated = heartsLeft <= 0;
  const players = state.players.map((player) =>
    player.id === holder.id ? { ...player, hearts: heartsLeft, alive: heartsLeft > 0 } : player,
  );
  const punishment = state.settings.punishmentsEnabled
    ? pickPunishment(rng, avoidPunishmentId ?? state.explosion?.punishment?.id ?? null)
    : null;
  const explosion: ExplosionInfo = {
    id: `${game.roundId}-boom`,
    roundId: game.roundId,
    roundNumber: game.roundNumber,
    holderId: holder.id,
    holderName: holder.name,
    holderAvatar: holder.avatar,
    punishment,
    heartsLeft,
    eliminated,
    explodedAt: now,
  };
  return bump(
    state,
    {
      phase: 'exploded',
      players,
      game: null,
      explosion,
    },
    now,
  );
}

/**
 * Host clicks "Chơi tiếp" after an explosion: either crowns the last survivor
 * or starts the next round with the bomb moving to the next alive player.
 */
export function continueAfterExplosion(
  state: RoomState,
  hostId: string,
  bag: ShuffleBag,
  now: number = Date.now(),
  rng: Rng = Math.random,
): RoomState {
  if (hostId !== state.hostId || state.phase !== 'exploded') return state;
  const alive = state.players.filter((player) => player.alive && !player.spectator);
  if (alive.length <= 1) {
    return bump(
      state,
      {
        phase: 'gameover',
        game: null,
        winnerId: alive[0]?.id ?? null,
      },
      now,
    );
  }
  const lastHolderId = state.explosion?.holderId ?? null;
  const nextHolder = nextAliveId(state.players, lastHolderId) ?? nextAliveIdAllowSelf(state.players, lastHolderId);
  if (!nextHolder) return state;
  return startRound(state, nextHolder, bag, now, rng, state.roundCounter + 1);
}

/** Host sends everyone back to the lobby while keeping settings and players. */
export function resetToLobby(state: RoomState, hostId: string, now: number = Date.now()): RoomState {
  if (hostId !== state.hostId) return state;
  if (state.phase === 'lobby') return state;
  const players = state.players.map((player) => ({
    ...player,
    hearts: START_HEARTS,
    alive: true,
    spectator: false,
  }));
  return bump(
    state,
    {
      phase: 'lobby',
      players,
      game: null,
      explosion: null,
      winnerId: null,
      roundCounter: 0,
    },
    now,
  );
}

/* ------------------------------------------------------------------ */
/* Runtime guards (realtime payloads)                                  */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Caps for untrusted realtime payloads (names/avatars are 20 chars in the UI). */
const MAX_ID_LENGTH = 64;
const MAX_PLAYER_NAME_LENGTH = 40;
const MAX_AVATAR_LENGTH = 32;

export function isPlayer(value: unknown): value is Player {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    value.id.length <= MAX_ID_LENGTH &&
    typeof value.name === 'string' &&
    value.name.length <= MAX_PLAYER_NAME_LENGTH &&
    typeof value.avatar === 'string' &&
    value.avatar.length <= MAX_AVATAR_LENGTH &&
    typeof value.hearts === 'number' &&
    Number.isFinite(value.hearts) &&
    typeof value.alive === 'boolean' &&
    typeof value.isHost === 'boolean' &&
    typeof value.spectator === 'boolean' &&
    typeof value.joinedAt === 'number' &&
    Number.isFinite(value.joinedAt)
  );
}

export function isChallengeInstance(value: unknown): value is ChallengeInstance {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || typeof value.type !== 'string') return false;
  if (!(CHALLENGE_IDS as readonly string[]).includes(value.type)) return false;
  if (value.difficulty !== 'easy' && value.difficulty !== 'wild') return false;
  if (!isRecord(value.data) || value.data.type !== value.type) return false;
  return true;
}

export function isBombState(value: unknown): value is BombState {
  if (!isRecord(value)) return false;
  return (
    typeof value.roundId === 'string' &&
    typeof value.roundNumber === 'number' &&
    typeof value.holderId === 'string' &&
    typeof value.startedAt === 'number' &&
    typeof value.fuseMs === 'number' &&
    typeof value.passCount === 'number' &&
    isChallengeInstance(value.challenge)
  );
}

export function isExplosionInfo(value: unknown): value is ExplosionInfo {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== 'string' ||
    typeof value.roundId !== 'string' ||
    typeof value.roundNumber !== 'number' ||
    typeof value.holderId !== 'string' ||
    typeof value.holderName !== 'string' ||
    typeof value.holderAvatar !== 'string' ||
    typeof value.heartsLeft !== 'number' ||
    typeof value.eliminated !== 'boolean' ||
    typeof value.explodedAt !== 'number'
  ) {
    return false;
  }
  if (value.punishment === null) return true;
  return (
    isRecord(value.punishment) &&
    typeof value.punishment.id === 'string' &&
    typeof value.punishment.emoji === 'string' &&
    typeof value.punishment.text === 'string'
  );
}

export function isRoomSettings(value: unknown): value is RoomSettings {
  if (!isRecord(value)) return false;
  return (
    typeof value.fusePreset === 'string' &&
    value.fusePreset in FUSE_PRESETS &&
    typeof value.challengeMode === 'string' &&
    value.challengeMode in CHALLENGE_MODES &&
    typeof value.punishmentsEnabled === 'boolean'
  );
}

export function isRoomState(value: unknown): value is RoomState {
  if (!isRecord(value)) return false;
  if (
    typeof value.roomId !== 'string' ||
    value.roomId.length === 0 ||
    value.roomId.length > MAX_ID_LENGTH ||
    typeof value.hostId !== 'string' ||
    value.hostId.length > MAX_ID_LENGTH ||
    typeof value.phase !== 'string' ||
    !PHASES.includes(value.phase as GamePhase) ||
    !isRoomSettings(value.settings) ||
    !Array.isArray(value.players) ||
    value.players.length > MAX_PLAYERS ||
    !value.players.every(isPlayer) ||
    (value.winnerId !== null && typeof value.winnerId !== 'string')
  ) {
    return false;
  }
  if (
    typeof value.roundCounter !== 'number' ||
    !Number.isFinite(value.roundCounter) ||
    typeof value.rev !== 'number' ||
    !Number.isFinite(value.rev) ||
    typeof value.updatedAt !== 'number' ||
    !Number.isFinite(value.updatedAt)
  ) {
    return false;
  }
  if (value.game !== null && !isBombState(value.game)) return false;
  if (value.explosion !== null && !isExplosionInfo(value.explosion)) return false;
  return true;
}

export function isStateEnvelope(value: unknown): value is { state: RoomState } {
  return isRecord(value) && isRoomState(value.state);
}

export function isIntentEnvelope(value: unknown): value is IntentEnvelope {
  if (!isRecord(value) || typeof value.from !== 'string' || !isRecord(value.intent)) return false;
  const intent = value.intent;
  if (intent.type === 'join') {
    return typeof intent.name === 'string' && typeof intent.avatar === 'string';
  }
  if (intent.type === 'request_state') return true;
  if (intent.type === 'pass') {
    if (typeof intent.holderId !== 'string' || typeof intent.challengeId !== 'string') return false;
    if (intent.targetId !== undefined && typeof intent.targetId !== 'string') return false;
    return true;
  }
  return false;
}

export function makeIntentEnvelope(from: string, intent: Intent): IntentEnvelope {
  return { from, intent };
}
