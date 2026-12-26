import type { RoomState } from './types';

const CLIENT_ID_KEY = 'hot-potato:client:v1';
const HOST_KEY_PREFIX = 'hot-potato:host:';
const SNAPSHOT_KEY_PREFIX = 'hot-potato:snapshot:';
const MUTED_KEY = 'hot-potato:muted:v1';

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Stable per-browser client id used for Presence and player identity. */
export function getOrCreateClientId(): string {
  const storage = getStorage();
  const fallback = () => `client-${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
  if (!storage) return '';
  try {
    const existing = storage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 8 && existing.length <= 80) return existing;
    const created = fallback();
    storage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return fallback();
  }
}

/** Home page marks a freshly generated room as hosted by this browser. */
export function markHostRoom(roomId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(`${HOST_KEY_PREFIX}${roomId}`, '1');
  } catch {
    // Ignore storage failures.
  }
}

export function isHostRoom(roomId: string): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(`${HOST_KEY_PREFIX}${roomId}`) === '1';
  } catch {
    return false;
  }
}

export function saveRoomSnapshot(roomId: string, state: RoomState): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(`${SNAPSHOT_KEY_PREFIX}${roomId}`, JSON.stringify(state));
  } catch {
    // Ignore quota / private-mode failures.
  }
}

export function loadRoomSnapshot(roomId: string): unknown {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${SNAPSHOT_KEY_PREFIX}${roomId}`);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function clearRoomSnapshot(roomId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(`${SNAPSHOT_KEY_PREFIX}${roomId}`);
  } catch {
    // Ignore.
  }
}

export function loadMuted(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    return storage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Ignore.
  }
}
