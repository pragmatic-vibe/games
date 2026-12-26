import type { RaceDuration, RaceMode } from './race-engine';
import { MAX_COWS } from './entries';

export interface SharedRaceConfig {
  names: string[];
  seed: number;
  durationSec: RaceDuration;
  mode: RaceMode;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeEntries(names: string[]): string {
  return toBase64Url(JSON.stringify(names));
}

export function decodeEntries(encoded: string): string[] | null {
  try {
    const parsed: unknown = JSON.parse(fromBase64Url(encoded));
    if (!Array.isArray(parsed)) return null;
    const names = parsed
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.replace(/\s+/g, ' ').trim())
      .filter((item) => item.length > 0)
      .slice(0, MAX_COWS);
    return names.length > 0 ? names : null;
  } catch {
    return null;
  }
}

function normalizeDuration(value: unknown): RaceDuration {
  return value === 10 || value === 35 ? value : 20;
}

function normalizeMode(value: unknown): RaceMode {
  return value === 'ranking' ? 'ranking' : 'winner';
}

export function buildShareUrl(
  originPath: string,
  config: { entries: { name: string }[]; seed: number; durationSec: RaceDuration; mode: RaceMode },
): string {
  const params = new URLSearchParams();
  params.set('e', encodeEntries(config.entries.map((entry) => entry.name)));
  params.set('seed', String(Math.trunc(config.seed)));
  params.set('duration', String(config.durationSec));
  params.set('mode', config.mode);
  const base = originPath.split('?')[0].split('#')[0] || '/';
  return `${base}?${params.toString()}`;
}

export function parseShareSearch(search: string): SharedRaceConfig | null {
  try {
    const params = new URLSearchParams(search);
    const encoded = params.get('e');
    const seedRaw = params.get('seed');
    if (!encoded || seedRaw == null) return null;
    const names = decodeEntries(encoded);
    if (!names) return null;
    const seedNumber = Number(seedRaw);
    if (!Number.isFinite(seedNumber)) return null;
    const seed = Math.abs(Math.trunc(seedNumber)) % 1_000_000_000;
    return {
      names,
      seed,
      durationSec: normalizeDuration(Number(params.get('duration'))),
      mode: normalizeMode(params.get('mode')),
    };
  } catch {
    return null;
  }
}
