import { describe, expect, it } from 'vitest';

import {
  carryTurnClock,
  clockUrgency,
  describeTurnSeconds,
  formatClock,
  isClockExpired,
  isClockRunning,
  makeTurnClock,
  normalizeTurnSeconds,
  remainingOnClock,
} from './timer';

describe('Turn clock helpers', () => {
  it('normalizes supported per-turn limits and falls back to unlimited', () => {
    expect(normalizeTurnSeconds(0)).toBe(0);
    expect(normalizeTurnSeconds(15)).toBe(15);
    expect(normalizeTurnSeconds('30')).toBe(30);
    expect(normalizeTurnSeconds(60)).toBe(60);
    expect(normalizeTurnSeconds(99)).toBe(0);
    expect(normalizeTurnSeconds(-15)).toBe(0);
    expect(normalizeTurnSeconds('abc')).toBe(0);
    expect(normalizeTurnSeconds(null)).toBe(0);
    expect(normalizeTurnSeconds(undefined)).toBe(0);
  });

  it('creates clocks and reports running state', () => {
    expect(makeTurnClock(30)).toEqual({ durationMs: 30000, remainingMs: 30000 });
    expect(makeTurnClock(0)).toEqual({ durationMs: 0, remainingMs: 0 });
    expect(isClockRunning(makeTurnClock(15))).toBe(true);
    expect(isClockRunning(makeTurnClock(0))).toBe(false);
    expect(isClockRunning(null)).toBe(false);
  });

  it('computes remaining time and expiration from a local sync point', () => {
    const clock = { durationMs: 30000, remainingMs: 30000 };
    expect(remainingOnClock(clock, 1000, 1000)).toBe(30000);
    expect(remainingOnClock(clock, 1000, 11000)).toBe(20000);
    expect(remainingOnClock(clock, 1000, 31000)).toBe(0);
    expect(remainingOnClock(clock, 1000, 900)).toBe(30000); // negative elapsed is clamped
    expect(remainingOnClock({ durationMs: 0, remainingMs: 0 }, 0, 99999)).toBe(0);

    expect(isClockExpired(clock, 1000, 30999)).toBe(false);
    expect(isClockExpired(clock, 1000, 31000)).toBe(true);
    expect(isClockExpired({ durationMs: 0, remainingMs: 0 }, 0, 99999)).toBe(false);
  });

  it('carries remaining time across non-turn updates without resetting', () => {
    const clock = { durationMs: 30000, remainingMs: 30000 };
    expect(carryTurnClock(clock, 1000, 13500)).toEqual({ durationMs: 30000, remainingMs: 17500 });
    // Never carries below zero
    expect(carryTurnClock(clock, 1000, 999999)).toEqual({ durationMs: 30000, remainingMs: 0 });
    expect(carryTurnClock({ durationMs: 0, remainingMs: 0 }, 0, 500)).toEqual({ durationMs: 0, remainingMs: 0 });
  });

  it('formats mm:ss rounding up partial seconds', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(1)).toBe('0:01');
    expect(formatClock(1500)).toBe('0:02');
    expect(formatClock(59000)).toBe('0:59');
    expect(formatClock(60000)).toBe('1:00');
    expect(formatClock(61001)).toBe('1:02');
    expect(formatClock(-5)).toBe('0:00');
    expect(formatClock(Number.NaN)).toBe('0:00');
  });

  it('describes and classifies clock urgency', () => {
    expect(describeTurnSeconds(0)).toBe('Không giới hạn');
    expect(describeTurnSeconds(15)).toBe('15 giây / lượt');
    expect(describeTurnSeconds(60)).toBe('60 giây / lượt');
    expect(describeTurnSeconds(42)).toBe('Không giới hạn');

    expect(clockUrgency(0, 0)).toBe('calm');
    expect(clockUrgency(5000, 30000)).toBe('danger');
    expect(clockUrgency(4000, 30000)).toBe('danger');
    expect(clockUrgency(9000, 30000)).toBe('warn');
    expect(clockUrgency(20000, 30000)).toBe('calm');
    expect(clockUrgency(5200, 15000)).toBe('warn');
    expect(clockUrgency(6000, 15000)).toBe('calm');
    expect(clockUrgency(12000, 15000)).toBe('calm');
  });
});
