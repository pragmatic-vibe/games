import { describe, expect, it } from 'vitest';

import { ShuffleBag } from './challenges';
import {
  DEFAULT_SETTINGS,
  bombIntensity,
  continueAfterExplosion,
  createLobbyState,
  explodeBomb,
  fuseMsForPreset,
  isIntentEnvelope,
  isRoomState,
  isStateEnvelope,
  joinPlayer,
  makeIntentEnvelope,
  passBomb,
  removePlayer,
  resetToLobby,
  startNewGame,
  updateSettings,
} from './game';
import { extractPresence } from './realtime';
import { normalizeRoomId } from './room-id';
import { FUSE_PRESETS, MAX_PLAYERS, START_HEARTS, type RoomState } from './types';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fixedRng(value = 0.5): () => number {
  return () => value;
}

function makeLobby(): RoomState {
  let state = createLobbyState('bom-test', 'host-1', 'An', '🐸', 1000);
  state = joinPlayer(state, { id: 'p2', name: 'Bình', avatar: '🐯' }, 1100).state;
  state = joinPlayer(state, { id: 'p3', name: 'Chi', avatar: '🐼' }, 1200).state;
  return state;
}

function start(state: RoomState, bag = new ShuffleBag('mixed', mulberry32(Math.round(0.3 * 1000))), now = 2000): RoomState {
  return startNewGame(state, state.hostId, bag, now, mulberry32(Math.round(0.4 * 1000)));
}

describe('Lobby & players', () => {
  it('creates a lobby with the host and default settings', () => {
    const state = createLobbyState('bom-aaaa', 'host-1', '  An   Nguyễn ', '🐸', 100);
    expect(state.phase).toBe('lobby');
    expect(state.hostId).toBe('host-1');
    expect(state.settings).toEqual(DEFAULT_SETTINGS);
    expect(state.players).toHaveLength(1);
    expect(state.players[0]).toMatchObject({
      id: 'host-1',
      name: 'An Nguyễn',
      avatar: '🐸',
      hearts: START_HEARTS,
      alive: true,
      isHost: true,
      spectator: false,
    });
  });

  it('joins new players, updates existing profiles and caps at MAX_PLAYERS', () => {
    let state = createLobbyState('bom-aaaa', 'host-1', 'An', '🐸', 100);
    const joined = joinPlayer(state, { id: 'p2', name: 'Bình', avatar: '🐯' }, 200);
    expect(joined.joined).toBe(true);
    expect(joined.state.players).toHaveLength(2);
    expect(joined.state.rev).toBe(state.rev + 1);
    state = joined.state;

    const updated = joinPlayer(state, { id: 'p2', name: 'Bình Béo', avatar: '🦊' }, 300);
    expect(updated.state.players).toHaveLength(2);
    expect(updated.state.players.find((p) => p.id === 'p2')).toMatchObject({ name: 'Bình Béo', avatar: '🦊' });

    // Same info again = no-op
    const noop = joinPlayer(updated.state, { id: 'p2', name: 'Bình Béo', avatar: '🦊' }, 400);
    expect(noop.state).toBe(updated.state);

    let full = updated.state;
    for (let i = full.players.length; i < MAX_PLAYERS; i++) {
      const result = joinPlayer(full, { id: `extra-${i}`, name: `Khách ${i}`, avatar: '🐵' }, 500 + i);
      expect(result.joined).toBe(true);
      full = result.state;
    }
    expect(full.players).toHaveLength(MAX_PLAYERS);
    const overflow = joinPlayer(full, { id: 'overflow', name: 'Tràn', avatar: '👻' }, 900);
    expect(overflow.joined).toBe(false);
    expect(overflow.reason).toBe('full');
    expect(overflow.state).toBe(full);
  });

  it('only the host can change settings, remove players, and only in lobby', () => {
    let state = makeLobby();
    const changed = updateSettings(state, 'p2', { fusePreset: 'tense' }, 1500);
    expect(changed).toBe(state);
    state = updateSettings(state, 'host-1', { fusePreset: 'tense', challengeMode: 'wild', punishmentsEnabled: false }, 1600);
    expect(state.settings).toEqual({ fusePreset: 'tense', challengeMode: 'wild', punishmentsEnabled: false });
    expect(updateSettings(state, 'host-1', { fusePreset: 'fast' }, 1700).settings.fusePreset).toBe('fast');

    expect(removePlayer(state, 'p2', 'p3')).toBe(state);
    expect(removePlayer(state, 'host-1', 'host-1')).toBe(state);
    const removed = removePlayer(state, 'host-1', 'p3', 1800);
    expect(removed.players.map((p) => p.id)).toEqual(['host-1', 'p2']);

    const playing = start(state);
    expect(updateSettings(playing, 'host-1', { fusePreset: 'fast' }, 2100)).toBe(playing);
    expect(removePlayer(playing, 'host-1', 'p3', 2100)).toBe(playing);
  });
});

describe('Game start & passing', () => {
  it('requires the host and at least two players to start', () => {
    const solo = createLobbyState('bom-test', 'host-1', 'An', '🐸', 1000);
    expect(start(solo)).toBe(solo);
    const lobby = makeLobby();
    expect(startNewGame(lobby, 'p2', new ShuffleBag('mixed', mulberry32(Math.round(0.5 * 1000))), 2000, mulberry32(Math.round(0.5 * 1000)))).toBe(lobby);

    const playing = start(lobby);
    expect(playing.phase).toBe('playing');
    expect(playing.roundCounter).toBe(1);
    expect(playing.game).not.toBeNull();
    expect(playing.game!.passCount).toBe(0);
    expect(playing.game!.fuseMs).toBeGreaterThanOrEqual(FUSE_PRESETS.medium.minMs);
    expect(playing.game!.fuseMs).toBeLessThanOrEqual(FUSE_PRESETS.medium.maxMs);
    expect(playing.players.some((player) => player.id === playing.game!.holderId && player.alive)).toBe(true);
    expect(playing.winnerId).toBeNull();
  });

  it('lets only the current holder pass with the active challenge and keeps the fuse burning', () => {
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    const playing = start(makeLobby(), bag, 5000);
    const game = playing.game!;
    const nextAlive = playing.players[(playing.players.findIndex((p) => p.id === game.holderId) + 1) % playing.players.length];

    // Wrong holder / challenge are rejected
    const wrongHolder = playing.players.find((p) => p.id !== game.holderId)!;
    expect(passBomb(playing, { holderId: wrongHolder.id, challengeId: game.challenge.id }, bag, 5100, mulberry32(Math.round(0.3 * 1000)))).toBe(playing);
    expect(passBomb(playing, { holderId: game.holderId, challengeId: 'wrong-challenge' }, bag, 5100, mulberry32(Math.round(0.3 * 1000)))).toBe(playing);

    const passed = passBomb(playing, { holderId: game.holderId, challengeId: game.challenge.id }, bag, 5200, mulberry32(Math.round(0.3 * 1000)));
    expect(passed).not.toBe(playing);
    expect(passed.game!.holderId).toBe(nextAlive.id);
    expect(passed.game!.passCount).toBe(1);
    expect(passed.game!.startedAt).toBe(game.startedAt);
    expect(passed.game!.fuseMs).toBe(game.fuseMs);
    expect(passed.game!.challenge.id).not.toBe(game.challenge.id);
    expect(passed.game!.challenge.type).not.toBe(game.challenge.type);
    expect(passed.rev).toBe(playing.rev + 1);
  });

  it('supports target_pass only for other alive players', () => {
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    const playing = start(makeLobby(), bag, 5000);
    const game = playing.game!;
    const others = playing.players.filter((p) => p.id !== game.holderId);
    expect(passBomb(playing, { holderId: game.holderId, challengeId: game.challenge.id, targetId: game.holderId }, bag, 5100, mulberry32(Math.round(0.3 * 1000)))).toBe(playing);
    expect(passBomb(playing, { holderId: game.holderId, challengeId: game.challenge.id, targetId: 'missing' }, bag, 5100, mulberry32(Math.round(0.3 * 1000)))).toBe(playing);
    const passed = passBomb(playing, { holderId: game.holderId, challengeId: game.challenge.id, targetId: others[1].id }, bag, 5200, mulberry32(Math.round(0.3 * 1000)));
    expect(passed.game!.holderId).toBe(others[1].id);
    expect(passed.game!.passCount).toBe(1);
  });
});

describe('Explosions, hearts & game over', () => {
  it('loses a heart, stores punishment info, and only the host continues', () => {
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    const playing = start(makeLobby(), bag, 5000);
    const holderId = playing.game!.holderId;
    const holderBefore = playing.players.find((p) => p.id === holderId)!;
    const exploded = explodeBomb(playing, 6000, mulberry32(Math.round(0.5 * 1000)), 'water');

    expect(exploded.phase).toBe('exploded');
    expect(exploded.game).toBeNull();
    expect(exploded.explosion).not.toBeNull();
    expect(exploded.explosion!.holderId).toBe(holderId);
    expect(exploded.explosion!.heartsLeft).toBe(holderBefore.hearts - 1);
    expect(exploded.explosion!.eliminated).toBe(false);
    expect(exploded.explosion!.punishment).not.toBeNull();
    expect(exploded.explosion!.punishment!.id).not.toBe('water');
    expect(exploded.players.find((p) => p.id === holderId)).toMatchObject({ hearts: 2, alive: true });

    // Can't explode twice or pass while exploded
    expect(explodeBomb(exploded, 6100, mulberry32(Math.round(0.5 * 1000)))).toBe(exploded);
    expect(passBomb(exploded, { holderId, challengeId: 'x' }, bag, 6100, mulberry32(Math.round(0.3 * 1000)))).toBe(exploded);

    // Guest cannot continue
    expect(continueAfterExplosion(exploded, 'p2', bag, 7000, mulberry32(Math.round(0.3 * 1000)))).toBe(exploded);
    const continued = continueAfterExplosion(exploded, 'host-1', bag, 7000, mulberry32(Math.round(0.3 * 1000)));
    expect(continued.phase).toBe('playing');
    expect(continued.roundCounter).toBe(2);
    expect(continued.game!.roundNumber).toBe(2);
    expect(continued.game!.passCount).toBe(0);
    expect(continued.game!.holderId).not.toBe(holderId);
    expect(continued.explosion).toBeNull();
  });

  it('eliminates a player at zero hearts, then crowns the last survivor', () => {
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    let state = start(makeLobby(), bag, 5000);
    let now = 6000;
    // Explode twice on whoever holds the bomb, then keep going until gameover.
    let guard = 0;
    let eliminated = false;
    while (state.phase !== 'gameover' && guard < 30) {
      guard += 1;
      if (state.phase === 'playing') {
        state = explodeBomb(state, now, mulberry32(Math.round(0.5 * 1000)));
        now += 100;
        if (state.explosion?.eliminated) eliminated = true;
      } else if (state.phase === 'exploded') {
        state = continueAfterExplosion(state, 'host-1', bag, now, mulberry32(Math.round(0.3 * 1000)));
        now += 100;
      }
    }
    expect(eliminated).toBe(true);
    expect(state.phase).toBe('gameover');
    const alive = state.players.filter((p) => p.alive);
    expect(alive).toHaveLength(1);
    expect(state.winnerId).toBe(alive[0].id);
    expect(alive[0].hearts).toBeGreaterThan(0);
    expect(state.players.filter((p) => !p.alive).every((p) => p.hearts === 0)).toBe(true);
  });

  it('omits punishments when disabled in settings', () => {
    let lobby = makeLobby();
    lobby = updateSettings(lobby, 'host-1', { punishmentsEnabled: false }, 1500);
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    const playing = start(lobby, bag, 5000);
    const exploded = explodeBomb(playing, 6000, mulberry32(Math.round(0.5 * 1000)));
    expect(exploded.explosion!.punishment).toBeNull();
  });

  it('resets back to the lobby (host only) keeping settings and players', () => {
    let lobby = makeLobby();
    lobby = updateSettings(lobby, 'host-1', { fusePreset: 'fast', challengeMode: 'easy' }, 1500);
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    let state = start(lobby, bag, 5000);
    state = explodeBomb(state, 6000, mulberry32(Math.round(0.5 * 1000)));
    expect(resetToLobby(state, 'p2', 7000)).toBe(state);
    const reset = resetToLobby(state, 'host-1', 7000);
    expect(reset.phase).toBe('lobby');
    expect(reset.settings).toEqual({ fusePreset: 'fast', challengeMode: 'easy', punishmentsEnabled: true });
    expect(reset.game).toBeNull();
    expect(reset.explosion).toBeNull();
    expect(reset.players.every((p) => p.alive && p.hearts === START_HEARTS && !p.spectator)).toBe(true);
  });

  it('adds mid-game joiners as spectators and promotes them next game', () => {
    const bag = new ShuffleBag('mixed', mulberry32(Math.round(0.25 * 1000)));
    const playing = start(makeLobby(), bag, 5000);
    const joined = joinPlayer(playing, { id: 'late', name: 'Khách Muộn', avatar: '👽' }, 5500);
    expect(joined.joined).toBe(true);
    const late = joined.state.players.find((p) => p.id === 'late')!;
    expect(late).toMatchObject({ spectator: true, alive: false, hearts: 0, isHost: false });
    // Late joiner cannot be a target for target_pass
    const passed = passBomb(
      joined.state,
      { holderId: joined.state.game!.holderId, challengeId: joined.state.game!.challenge.id, targetId: 'late' },
      bag,
      5600,
      mulberry32(Math.round(0.3 * 1000)),
    );
    expect(passed).toBe(joined.state);

    // Reset to lobby and start a new game: everyone becomes alive with full hearts.
    const lobby = resetToLobby(joined.state, 'host-1', 6000);
    expect(lobby.players.find((p) => p.id === 'late')).toMatchObject({ spectator: false, alive: true, hearts: START_HEARTS });
    const next = start(lobby, bag, 7000);
    expect(next.phase).toBe('playing');
    const nextAlive = next.players.filter((p) => p.alive);
    expect(nextAlive).toHaveLength(4);
  });
});

describe('Timing helpers & runtime guards', () => {
  it('computes fuse ranges and bomb intensity safely', () => {
    for (const preset of Object.values(FUSE_PRESETS)) {
      for (const r of [0, 0.25, 0.5, 0.99, 1]) {
        const ms = fuseMsForPreset(preset.id, fixedRng(r));
        expect(ms).toBeGreaterThanOrEqual(preset.minMs);
        expect(ms).toBeLessThanOrEqual(preset.maxMs);
      }
    }
    const bomb = { startedAt: 1000, fuseMs: 2000 };
    expect(bombIntensity(bomb, 500)).toBe(0);
    expect(bombIntensity(bomb, 1000)).toBe(0);
    expect(bombIntensity(bomb, 2000)).toBe(0.5);
    expect(bombIntensity(bomb, 3000)).toBe(1);
    expect(bombIntensity(bomb, 99999)).toBe(1);
  });

  it('guards room states and intent envelopes from malformed realtime payloads', () => {
    const state = makeLobby();
    expect(isRoomState(state)).toBe(true);
    expect(isStateEnvelope({ state })).toBe(true);
    expect(isRoomState({ ...state, phase: 'sleeping' })).toBe(false);
    expect(isRoomState({ ...state, players: 'nope' })).toBe(false);
    expect(isRoomState({ ...state, settings: { ...state.settings, fusePreset: 'instant' } })).toBe(false);
    expect(isRoomState({ ...state, winnerId: 123 })).toBe(false);

    const playing = start(state);
    expect(isRoomState(playing)).toBe(true);
    expect(isRoomState({ ...playing, game: { ...playing.game, challenge: { id: 'x', type: 'math', difficulty: 'easy', data: { type: 'math' } } } })).toBe(true);
    expect(isRoomState({ ...playing, game: { ...playing.game, challenge: { id: 'x', type: 'unknown', difficulty: 'easy', data: { type: 'unknown' } } } })).toBe(false);
    expect(isRoomState({ ...playing, game: { ...playing.game, challenge: null } })).toBe(false);

    expect(isIntentEnvelope(makeIntentEnvelope('p2', { type: 'join', name: 'Bình', avatar: '🐯' }))).toBe(true);
    expect(isIntentEnvelope(makeIntentEnvelope('p2', { type: 'pass', holderId: 'p2', challengeId: 'c1' }))).toBe(true);
    expect(isIntentEnvelope({ from: 'p2', intent: { type: 'pass', holderId: 'p2', challengeId: 123 } })).toBe(false);
    expect(isIntentEnvelope({ from: 'p2', intent: { type: 'join', name: 5, avatar: '🐯' } })).toBe(false);
    expect(isIntentEnvelope({ from: 'p2', intent: { type: 'hack' } })).toBe(false);
    expect(isIntentEnvelope(null)).toBe(false);
  });

  it('extracts unique presence participants preferring host role and normalizes room ids', () => {
    const presence = {
      'hot-potato-room:bom-84x2': [
        { clientId: 'host-1', role: 'host', name: 'An', joinedAt: 10 },
        { clientId: 'guest-1', role: 'guest', name: 'Bình', joinedAt: 20 },
      ],
      anotherKey: [
        { clientId: 'guest-1', role: 'guest', name: 'Bình', joinedAt: 25 },
        { clientId: 'host-1', role: 'guest', name: 'An', joinedAt: 30 },
        { role: 'guest' },
        null,
      ],
    };
    const list = extractPresence(presence);
    expect(list).toHaveLength(2);
    expect(list.find((p) => p.clientId === 'host-1')?.role).toBe('host');
    expect(list.find((p) => p.clientId === 'guest-1')).toMatchObject({ role: 'guest', name: 'Bình' });
    expect(extractPresence(null)).toEqual([]);

    expect(normalizeRoomId('  BOM-84X2!! ')).toBe('bom-84x2');
    expect(normalizeRoomId('bom--84x2')).toBe('bom-84x2');
    expect(normalizeRoomId('///')).toBe('');
  });
});
