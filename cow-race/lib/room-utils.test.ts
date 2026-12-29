import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  COUNTDOWN_MS,
  localStartAtFromHostSync,
  localStartAtFromRaceStart,
  roomChannelName,
  type HostSyncPayload,
  type PresenceParticipant,
  type WatchPartyRacePayload,
} from './room-types';
import {
  buildRoomInviteUrl,
  createRaceId,
  extractParticipants,
  generateHostSecret,
  generateRoomId,
  getHostSecret,
  getOrCreateClientId,
  isLikelyHostSync,
  isLikelyRacePayload,
  normalizeRoomId,
  saveHostSecret,
} from './room-utils';
import type { CowEntry } from './types';

const cows: CowEntry[] = [
  { id: 'c1', name: 'An' },
  { id: 'c2', name: 'Bình' },
  { id: 'c3', name: 'Chi' },
];

function makeRacePayload(overrides: Partial<WatchPartyRacePayload> = {}): WatchPartyRacePayload {
  return {
    raceId: 'cow-4f9k-abc-1',
    roomId: 'cow-4f9k',
    hostId: 'host-secret',
    seed: 497247,
    cows,
    durationSec: 20,
    mode: 'winner',
    removeWinner: false,
    startAt: 103000,
    sentAt: 100000,
    ...overrides,
  };
}

/* ------------------------------------------------------------------ */
/* Minimal localStorage mock for browser storage helpers               */
/* ------------------------------------------------------------------ */

const memoryStore = new Map<string, string>();
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

beforeAll(() => {
  const fakeStorage = {
    getItem: (key: string) => memoryStore.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStore.set(key, String(value));
    },
    removeItem: (key: string) => {
      memoryStore.delete(key);
    },
    clear: () => memoryStore.clear(),
  };
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: fakeStorage },
    configurable: true,
    writable: true,
  });
});

afterAll(() => {
  if (originalWindowDescriptor) Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
  else Reflect.deleteProperty(globalThis, 'window');
});

beforeEach(() => {
  memoryStore.clear();
});

describe('Room ids, secrets & URLs', () => {
  it('generates cow-xxxxxxxxxxxx room ids without confusing characters', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const id = generateRoomId();
      expect(id).toMatch(/^cow-[abcdefghjkmnpqrstuvwxyz23456789]{12}$/);
      expect(id.slice(4)).not.toMatch(/[ilo01]/);
      ids.add(id);
    }
    expect(ids.size).toBeGreaterThan(1);
  });

  it('normalizes room ids from URLs and rejects empty results', () => {
    expect(normalizeRoomId('  COW-4F9K  ')).toBe('cow-4f9k');
    expect(normalizeRoomId('cow--4f9k!!')).toBe('cow-4f9k');
    expect(normalizeRoomId('///')).toBe('');
    expect(normalizeRoomId('a'.repeat(80))).toHaveLength(32);
  });

  it('stores the host secret per room in localStorage and never leaks it into the URL', () => {
    const hostId = generateHostSecret();
    expect(hostId.length).toBeGreaterThan(16);
    expect(generateHostSecret()).not.toBe(hostId);

    saveHostSecret('cow-4f9k', hostId);
    expect(getHostSecret('cow-4f9k')).toBe(hostId);
    expect(getHostSecret('cow-other')).toBeNull();

    const url = buildRoomInviteUrl('https://example.com', 'cow-4f9k');
    expect(url).toBe('https://example.com/room/cow-4f9k');
    expect(url).not.toContain(hostId);
  });

  it('keeps a stable client id in localStorage', () => {
    const first = getOrCreateClientId();
    const second = getOrCreateClientId();
    expect(first).toBe(second);
    expect(first.startsWith('client-')).toBe(true);
  });

  it('creates unique race ids and deterministic channel names', () => {
    const a = createRaceId('cow-4f9k', 123456, 5000);
    const b = createRaceId('cow-4f9k', 123456, 5000);
    expect(a).not.toBe(b);
    expect(a.startsWith('cow-4f9k-')).toBe(true);
    expect(roomChannelName('cow-4f9k')).toBe('cow-race-room:cow-4f9k');
  });
});

describe('Synchronized countdown clock helpers', () => {
  it('derives the local GO target from the host lead, independent of clock skew', () => {
    // Host clock is hours ahead; using absolute startAt would break the countdown.
    const receivedAt = 9_000_000;
    const target = localStartAtFromRaceStart({ startAt: 10_003_000, sentAt: 10_000_000 }, receivedAt);
    expect(target).toBe(receivedAt + 3000);
    expect(target - receivedAt).toBe(COUNTDOWN_MS);
  });

  it('clamps weird leads from malformed packets', () => {
    expect(localStartAtFromRaceStart({ startAt: 100_000, sentAt: 100_000 }, 500) - 500).toBe(0);
    expect(localStartAtFromRaceStart({ startAt: 1_000_000, sentAt: 0 }, 500) - 500).toBe(15000);
    expect(localStartAtFromRaceStart({ startAt: Number.NaN, sentAt: 0 }, 500) - 500).toBe(COUNTDOWN_MS);
  });

  it('aligns late joiners from HOST_SYNC: future countdown stays positive, past GO becomes negative', () => {
    // Race starts 3s after the host sent its UPCOMING countdown snapshot.
    const upcoming = localStartAtFromHostSync({ startAt: 103000 }, 100000, 800000);
    expect(upcoming - 800000).toBe(3000);
    // Race started 4s ago on host clock → local target is 4s in the past (catch-up).
    const past = localStartAtFromHostSync({ startAt: 100000 }, 104000, 800000);
    expect(past - 800000).toBe(-4000);
    // Race started 1s ago while host already sent the sync from the future countdown.
    const midCountdown = localStartAtFromHostSync({ startAt: 103000 }, 102000, 800000);
    expect(midCountdown - 800000).toBe(1000);
  });
});

describe('Presence & payload guards', () => {
  it('extracts unique Presence participants and prefers host role on duplicates', () => {
    const presence = {
      'cow-race-room:cow-4f9k': [
        { clientId: 'host-1', role: 'host', joinedAt: 10 },
        { clientId: 'viewer-1', role: 'viewer', joinedAt: 20 },
      ],
      anotherKey: [
        { clientId: 'viewer-1', role: 'viewer', joinedAt: 25 },
        { clientId: 'viewer-2', role: 'viewer', joinedAt: 30 },
        { clientId: 'host-1', role: 'viewer', joinedAt: 40 },
        { role: 'viewer', joinedAt: 50 },
        null,
      ],
    };
    const participants = extractParticipants(presence);
    expect(participants).toHaveLength(3);
    const byId = new Map<string, PresenceParticipant>(
      participants.map((participant) => [participant.clientId, participant]),
    );
    expect(byId.get('host-1')?.role).toBe('host');
    expect(byId.get('viewer-1')).toMatchObject({ role: 'viewer', joinedAt: 20 });
    expect(byId.get('viewer-2')?.role).toBe('viewer');
    expect(extractParticipants(null)).toEqual([]);
    expect(extractParticipants({ a: 'invalid' })).toEqual([]);
  });

  it('guards HOST_SYNC and RACE_START payload shapes', () => {
    const race = makeRacePayload();
    expect(isLikelyRacePayload(race)).toBe(true);
    expect(isLikelyRacePayload({ ...race, seed: 'abc' })).toBe(false);
    expect(isLikelyRacePayload({ ...race, durationSec: 99 })).toBe(false);
    expect(isLikelyRacePayload({ ...race, cows: null })).toBe(false);
    expect(isLikelyRacePayload({ ...race, cows: [{ id: 1, name: 'Bad' }] })).toBe(false);
    expect(isLikelyRacePayload({ ...race, removeWinner: 'yes' })).toBe(false);
    expect(isLikelyRacePayload({ ...race, startAt: Number.NaN })).toBe(false);
    expect(isLikelyRacePayload(null)).toBe(false);
    // Room id must match when the caller knows it.
    expect(isLikelyRacePayload(race, 'cow-4f9k')).toBe(true);
    expect(isLikelyRacePayload(race, 'cow-someone-else')).toBe(false);
    // Caps on arrays and strings.
    const tooManyCows = Array.from({ length: 51 }, (_, i) => ({ id: `c${i}`, name: 'Bo' }));
    expect(isLikelyRacePayload({ ...race, cows: tooManyCows })).toBe(false);
    expect(isLikelyRacePayload({ ...race, cows: [{ id: 'c1', name: 'x'.repeat(41) }] })).toBe(false);

    const sync: HostSyncPayload = {
      roomId: 'cow-4f9k',
      hostId: 'host-secret',
      rev: 123456,
      hostNow: 100000,
      phase: 'countdown',
      cows,
      durationSec: 20,
      mode: 'winner',
      removeWinner: false,
      race,
      results: null,
    };
    expect(isLikelyHostSync(sync)).toBe(true);
    expect(isLikelyHostSync({ ...sync, phase: 'sleeping' })).toBe(false);
    expect(isLikelyHostSync({ ...sync, rev: '1' })).toBe(false);
    expect(isLikelyHostSync({ ...sync, results: 'nope' })).toBe(false);
    expect(isLikelyHostSync({ ...sync, race: { broken: true } })).toBe(false);
    expect(isLikelyHostSync({ ...sync, cows: 'nope' })).toBe(false);
    expect(isLikelyHostSync(undefined)).toBe(false);
    expect(isLikelyHostSync(sync, 'cow-4f9k')).toBe(true);
    expect(isLikelyHostSync(sync, 'cow-someone-else')).toBe(false);

    const look = {
      paletteIndex: 0,
      palette: {
        name: 'Coral',
        base: '#111111',
        spot: '#222222',
        spotAlt: '#333333',
        snout: '#444444',
        cheek: '#555555',
        horn: '#666666',
        hoof: '#777777',
        accent: '#888888',
      },
      headAccessory: 'none',
      neckAccessory: 'bell',
    };
    const standing = { cowId: 'c1', name: 'An', index: 0, place: 1, finishTimeMs: 1000, progress: 1, look };
    const results = {
      seed: 1,
      durationSec: 20,
      mode: 'winner',
      totalTimeMs: 1000,
      winnerTimeMs: 1000,
      finishedCount: 1,
      standings: [standing],
      winner: standing,
    };
    expect(isLikelyHostSync({ ...sync, results })).toBe(true);
    expect(isLikelyHostSync({ ...sync, results: { ...results, winner: { cowId: 'c1' } } })).toBe(false);
    expect(isLikelyHostSync({ ...sync, results: { ...results, standings: 'nope' } })).toBe(false);
  });
});
