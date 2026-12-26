import type { CowEntry, RaceDuration, RaceMode } from './race-engine';
import { MAX_COWS } from './entries';

const KEYS = {
  setup: 'cow-race:setup:v1',
  muted: 'cow-race:muted:v1',
} as const;

export interface PersistedSetup {
  entries: CowEntry[];
  durationSec: RaceDuration;
  mode: RaceMode;
  removeWinner: boolean;
  seed: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeDuration(value: unknown): RaceDuration {
  return value === 10 || value === 35 ? value : 20;
}

function normalizeMode(value: unknown): RaceMode {
  return value === 'ranking' ? 'ranking' : 'winner';
}

function parseEntries(value: unknown): CowEntry[] | null {
  if (!Array.isArray(value)) return null;
  const entries: CowEntry[] = [];
  const seen = new Set<string>();
  for (const item of value.slice(0, MAX_COWS)) {
    if (!isRecord(item) || typeof item.name !== 'string' || typeof item.id !== 'string') continue;
    const name = item.name.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name || seen.has(item.id)) continue;
    seen.add(item.id);
    entries.push({ id: item.id, name });
  }
  return entries.length > 0 ? entries : null;
}

export function loadSetup(): PersistedSetup | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KEYS.setup);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const entries = parseEntries(parsed.entries);
    if (!entries) return null;
    const seedNumber =
      typeof parsed.seed === 'number' && Number.isFinite(parsed.seed)
        ? Math.abs(Math.trunc(parsed.seed))
        : 123456;
    return {
      entries,
      durationSec: normalizeDuration(parsed.durationSec),
      mode: normalizeMode(parsed.mode),
      removeWinner: parsed.removeWinner === true,
      seed: seedNumber,
    };
  } catch {
    return null;
  }
}

export function saveSetup(setup: PersistedSetup): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEYS.setup, JSON.stringify(setup));
  } catch {
    // Storage can be unavailable in private mode / quota exceeded — ignore.
  }
}

export function loadMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEYS.muted, muted ? '1' : '0');
  } catch {
    // Ignore storage failures.
  }
}
