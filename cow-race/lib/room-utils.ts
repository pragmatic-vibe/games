import {
  localStartAtFromHostSync,
  localStartAtFromRaceStart,
  type HostSyncPayload,
  type PresenceParticipant,
  type WatchPartyRacePayload,
} from './room-types';
import type { CowEntry, RaceResults } from './types';

export { localStartAtFromHostSync, localStartAtFromRaceStart };

const ROOM_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
// Long enough that room ids are not feasibly guessable; old short ids still
// join fine because normalizeRoomId has no minimum length.
const ROOM_ID_LENGTH = 12;
const ROOM_PREFIX = 'cow-';
const HOST_KEY_PREFIX = 'cow-race:host:';
const CLIENT_ID_KEY = 'cow-race:client:v1';

function randomString(length: number, alphabet: string): string {
  let result = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) result += alphabet[bytes[i] % alphabet.length];
  } else {
    for (let i = 0; i < length; i++) result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
}

/** Random room id, e.g. `cow-4f9kxq2mnp7z` (lowercase, avoids confusing characters). */
export function generateRoomId(): string {
  return `${ROOM_PREFIX}${randomString(ROOM_ID_LENGTH, ROOM_ALPHABET)}`;
}

export function normalizeRoomId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

/** Secret kept only in the host's localStorage; never part of the invite URL. */
export function generateHostSecret(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `host-${Date.now().toString(36)}-${randomString(24, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
}

export function saveHostSecret(roomId: string, hostId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${HOST_KEY_PREFIX}${roomId}`, hostId);
  } catch {
    // Ignore storage failures — host will still work for this tab.
  }
}

export function getHostSecret(roomId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`${HOST_KEY_PREFIX}${roomId}`);
  } catch {
    return null;
  }
}

/** Stable per-browser client id used for Presence keys. */
export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 8 && existing.length <= 80) return existing;
    const created = `client-${randomString(18, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
    window.localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `client-${randomString(18, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
  }
}

export function createRaceId(roomId: string, seed: number, now: number = Date.now()): string {
  return `${roomId}-${seed.toString(36)}-${now.toString(36)}-${randomString(4, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
}

export function buildRoomInviteUrl(originPath: string, roomId: string): string {
  const origin = originPath.split('?')[0].split('#')[0] || '';
  return `${origin}/room/${encodeURIComponent(roomId)}`;
}

/* ------------------------------------------------------------------ */
/* Presence helpers                                                    */
/* ------------------------------------------------------------------ */

export function extractParticipants(presenceState: unknown): PresenceParticipant[] {
  const byClient = new Map<string, PresenceParticipant>();
  if (typeof presenceState !== 'object' || presenceState === null) return [];
  for (const entries of Object.values(presenceState as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      if (typeof raw !== 'object' || raw === null) continue;
      const meta = raw as Record<string, unknown>;
      const clientId = typeof meta.clientId === 'string' ? meta.clientId : '';
      if (!clientId) continue;
      const role = meta.role === 'host' ? 'host' : 'viewer';
      const joinedAt = typeof meta.joinedAt === 'number' && Number.isFinite(meta.joinedAt) ? meta.joinedAt : 0;
      const existing = byClient.get(clientId);
      // A host presence entry wins over duplicate stale viewer entries for the same client.
      if (!existing || role === 'host' || (!existing.role && joinedAt > existing.joinedAt)) {
        byClient.set(clientId, { clientId, role, joinedAt });
      }
    }
  }
  return [...byClient.values()];
}

/* ------------------------------------------------------------------ */
/* Room-level payload validation helpers (runtime guards)              */
/* ------------------------------------------------------------------ */

/** Hard caps so a hostile peer cannot exhaust memory or break rendering. */
const MAX_COWS = 50;
const MAX_COW_NAME_LENGTH = 40;
const MAX_COW_ID_LENGTH = 64;
const MAX_ID_LENGTH = 160;
const MAX_STANDINGS = 50;
const MAX_COLOR_LENGTH = 32;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isBoundedString(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

function isCowList(value: unknown): value is CowEntry[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_COWS &&
    value.every(
      (item) =>
        isRecord(item) &&
        isBoundedString(item.id, MAX_COW_ID_LENGTH) &&
        isBoundedString(item.name, MAX_COW_NAME_LENGTH),
    )
  );
}

function isCowLook(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!Number.isInteger(value.paletteIndex)) return false;
  if (value.headAccessory !== 'sunglasses' && value.headAccessory !== 'cowboy' && value.headAccessory !== 'none') {
    return false;
  }
  if (value.neckAccessory !== 'bell' && value.neckAccessory !== 'scarf' && value.neckAccessory !== 'none') {
    return false;
  }
  const palette = value.palette;
  if (!isRecord(palette) || !isBoundedString(palette.name, MAX_COW_NAME_LENGTH)) return false;
  return ['base', 'spot', 'spotAlt', 'snout', 'cheek', 'horn', 'hoof', 'accent'].every((key) =>
    isBoundedString(palette[key], MAX_COLOR_LENGTH),
  );
}

function isStanding(value: unknown): boolean {
  return (
    isRecord(value) &&
    isBoundedString(value.cowId, MAX_COW_ID_LENGTH) &&
    isBoundedString(value.name, MAX_COW_NAME_LENGTH) &&
    Number.isInteger(value.index) &&
    (value.index as number) >= 0 &&
    Number.isInteger(value.place) &&
    (value.place as number) >= 1 &&
    (value.finishTimeMs === null || isFiniteNumber(value.finishTimeMs)) &&
    isFiniteNumber(value.progress) &&
    isCowLook(value.look)
  );
}

function isLikelyResults(value: unknown): value is RaceResults {
  return (
    isRecord(value) &&
    isFiniteNumber(value.seed) &&
    (value.durationSec === 10 || value.durationSec === 20 || value.durationSec === 35) &&
    (value.mode === 'winner' || value.mode === 'ranking') &&
    isFiniteNumber(value.totalTimeMs) &&
    isFiniteNumber(value.winnerTimeMs) &&
    Number.isInteger(value.finishedCount) &&
    (value.finishedCount as number) >= 0 &&
    Array.isArray(value.standings) &&
    value.standings.length > 0 &&
    value.standings.length <= MAX_STANDINGS &&
    value.standings.every(isStanding) &&
    isStanding(value.winner)
  );
}

export function isLikelyRacePayload(
  value: unknown,
  expectedRoomId?: string,
): value is WatchPartyRacePayload {
  if (!isRecord(value)) return false;
  const raw = value as Partial<WatchPartyRacePayload>;
  return (
    isBoundedString(raw.raceId, MAX_ID_LENGTH) &&
    isBoundedString(raw.roomId, MAX_ID_LENGTH) &&
    (expectedRoomId === undefined || raw.roomId === expectedRoomId) &&
    isBoundedString(raw.hostId, MAX_ID_LENGTH) &&
    isFiniteNumber(raw.seed) &&
    isCowList(raw.cows) &&
    isFiniteNumber(raw.startAt) &&
    isFiniteNumber(raw.sentAt) &&
    (raw.durationSec === 10 || raw.durationSec === 20 || raw.durationSec === 35) &&
    (raw.mode === 'winner' || raw.mode === 'ranking') &&
    typeof raw.removeWinner === 'boolean'
  );
}

export function isLikelyHostSync(value: unknown, expectedRoomId?: string): value is HostSyncPayload {
  if (!isRecord(value)) return false;
  const raw = value as Partial<HostSyncPayload>;
  return (
    isBoundedString(raw.roomId, MAX_ID_LENGTH) &&
    (expectedRoomId === undefined || raw.roomId === expectedRoomId) &&
    isBoundedString(raw.hostId, MAX_ID_LENGTH) &&
    isFiniteNumber(raw.rev) &&
    isFiniteNumber(raw.hostNow) &&
    isCowList(raw.cows) &&
    (raw.durationSec === 10 || raw.durationSec === 20 || raw.durationSec === 35) &&
    (raw.mode === 'winner' || raw.mode === 'ranking') &&
    typeof raw.removeWinner === 'boolean' &&
    (raw.race === null || isLikelyRacePayload(raw.race, raw.roomId)) &&
    (raw.results === null || isLikelyResults(raw.results)) &&
    (raw.phase === 'idle' || raw.phase === 'countdown' || raw.phase === 'racing' || raw.phase === 'finished')
  );
}
