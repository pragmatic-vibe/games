import {
  localStartAtFromHostSync,
  localStartAtFromRaceStart,
  type HostSyncPayload,
  type PresenceParticipant,
  type WatchPartyRacePayload,
} from './room-types';
import type { CowEntry } from './types';

export { localStartAtFromHostSync, localStartAtFromRaceStart };

const ROOM_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const ROOM_ID_LENGTH = 4;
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

/** Random short room id, e.g. `cow-4f9k` (lowercase, avoids confusing characters). */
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

function isCowList(value: unknown): value is CowEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { id?: unknown }).id === 'string' &&
        typeof (item as { name?: unknown }).name === 'string',
    )
  );
}

function isLikelyResults(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const raw = value as { winner?: unknown; standings?: unknown };
  return (
    typeof raw.winner === 'object' &&
    raw.winner !== null &&
    Array.isArray(raw.standings) &&
    raw.standings.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { cowId?: unknown }).cowId === 'string' &&
        typeof (item as { name?: unknown }).name === 'string',
    )
  );
}

export function isLikelyRacePayload(value: unknown): value is WatchPartyRacePayload {
  if (typeof value !== 'object' || value === null) return false;
  const raw = value as Partial<WatchPartyRacePayload>;
  return (
    typeof raw.raceId === 'string' &&
    typeof raw.roomId === 'string' &&
    typeof raw.hostId === 'string' &&
    typeof raw.seed === 'number' &&
    Number.isFinite(raw.seed) &&
    isCowList(raw.cows) &&
    typeof raw.startAt === 'number' &&
    Number.isFinite(raw.startAt) &&
    typeof raw.sentAt === 'number' &&
    Number.isFinite(raw.sentAt) &&
    (raw.durationSec === 10 || raw.durationSec === 20 || raw.durationSec === 35) &&
    (raw.mode === 'winner' || raw.mode === 'ranking') &&
    typeof raw.removeWinner === 'boolean'
  );
}

export function isLikelyHostSync(value: unknown): value is HostSyncPayload {
  if (typeof value !== 'object' || value === null) return false;
  const raw = value as Partial<HostSyncPayload>;
  return (
    typeof raw.roomId === 'string' &&
    typeof raw.hostId === 'string' &&
    typeof raw.rev === 'number' &&
    Number.isFinite(raw.rev) &&
    typeof raw.hostNow === 'number' &&
    Number.isFinite(raw.hostNow) &&
    isCowList(raw.cows) &&
    (raw.durationSec === 10 || raw.durationSec === 20 || raw.durationSec === 35) &&
    (raw.mode === 'winner' || raw.mode === 'ranking') &&
    typeof raw.removeWinner === 'boolean' &&
    (raw.race === null || isLikelyRacePayload(raw.race)) &&
    (raw.results === null || isLikelyResults(raw.results)) &&
    (raw.phase === 'idle' || raw.phase === 'countdown' || raw.phase === 'racing' || raw.phase === 'finished')
  );
}
