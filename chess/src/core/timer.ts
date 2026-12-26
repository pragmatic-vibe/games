import { TURN_SECONDS_OPTIONS, type TurnClockSnapshot, type TurnSeconds } from './types';

/** Normalize arbitrary input to one of the supported per-turn limits (0 = unlimited). */
export function normalizeTurnSeconds(value: unknown): TurnSeconds {
  const numeric = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof numeric === 'number' && Number.isFinite(numeric)) {
    const whole = Math.trunc(numeric);
    if ((TURN_SECONDS_OPTIONS as readonly number[]).includes(whole)) return whole as TurnSeconds;
  }
  return 0;
}

/** A fresh clock for a new turn (full duration, or 0/0 when unlimited). */
export function makeTurnClock(turnSeconds: TurnSeconds | number, now = 0): TurnClockSnapshot {
  const seconds = normalizeTurnSeconds(turnSeconds);
  void now;
  return { durationMs: seconds * 1000, remainingMs: seconds * 1000 };
}

/** Carry the remaining time into a new snapshot without resetting the turn. */
export function carryTurnClock(previous: TurnClockSnapshot, syncedAt: number, now: number): TurnClockSnapshot {
  if (previous.durationMs <= 0) return { durationMs: 0, remainingMs: 0 };
  const remaining = remainingOnClock(previous, syncedAt, now);
  return { durationMs: previous.durationMs, remainingMs: remaining };
}

/** Remaining milliseconds on a clock snapshot, given when that snapshot was synced locally. */
export function remainingOnClock(clock: TurnClockSnapshot, syncedAt: number, now: number): number {
  if (clock.durationMs <= 0) return 0;
  const elapsed = Math.max(0, now - syncedAt);
  return Math.max(0, clock.remainingMs - elapsed);
}

export function isClockExpired(clock: TurnClockSnapshot, syncedAt: number, now: number): boolean {
  return clock.durationMs > 0 && remainingOnClock(clock, syncedAt, now) <= 0;
}

export function isClockRunning(clock: TurnClockSnapshot | null | undefined): boolean {
  return Boolean(clock && clock.durationMs > 0);
}

/** Format ms as m:ss (or 0:00). */
export function formatClock(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalSeconds = Math.ceil(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function describeTurnSeconds(seconds: number): string {
  const normalized = normalizeTurnSeconds(seconds);
  if (normalized === 0) return 'Không giới hạn';
  return `${normalized} giây / lượt`;
}

export function clockUrgency(ms: number, durationMs: number): 'calm' | 'warn' | 'danger' {
  if (durationMs <= 0) return 'calm';
  if (ms <= 5_000) return 'danger';
  if (ms <= Math.min(10_000, durationMs * 0.35)) return 'warn';
  return 'calm';
}
