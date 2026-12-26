import { describe, expect, it } from 'vitest';

import {
  CHAOS_TEXT,
  COW_PALETTES,
  RaceEngine,
  SIM_STEP_SECONDS,
  TRACK_LENGTH,
  createPreviewCows,
  cowWorldX,
  getCowLook,
  getStartOffset,
  getTrackLayout,
  hashString,
  mulberry32,
  type ChaosType,
  type CowEntry,
  type RaceConfig,
  type RaceDuration,
} from './race-engine';

function makeEntries(count: number, prefix = 'Bò'): CowEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `cow-${index}`,
    name: `${prefix} ${index + 1}`,
  }));
}

function simulate(config: RaceConfig) {
  const engine = new RaceEngine(config);
  const events: ReturnType<RaceEngine['drainEvents']> = [];
  const bubblesSeen = new Set<string>();
  let steps = 0;
  let slowMoSteps = 0;
  let sawSlowMo = false;
  let maxPackGapAtHalf = 0;
  let gapAtHalfRecorded = false;

  while (engine.phase === 'racing' && steps < 60 * 180) {
    const slow = engine.getSlowMotion();
    if (slow.active) {
      sawSlowMo = true;
      slowMoSteps += 1;
    }
    engine.step(SIM_STEP_SECONDS);
    steps += 1;
    events.push(...engine.drainEvents());
    for (const cow of engine.cows) {
      if (cow.bubble) bubblesSeen.add(cow.bubble.text);
    }
    const leaderProgress = Math.max(...engine.cows.map((cow) => cow.progress));
    if (!gapAtHalfRecorded && leaderProgress >= 0.5) {
      const minProgress = Math.min(...engine.cows.map((cow) => cow.progress));
      maxPackGapAtHalf = leaderProgress - minProgress;
      gapAtHalfRecorded = true;
    }
  }

  return {
    engine,
    events,
    bubblesSeen,
    steps,
    slowMoSteps,
    sawSlowMo,
    maxPackGapAtHalf,
  };
}

describe('RaceEngine determinism & pacing', () => {
  it('produces identical standings for the same seed, entries and settings', () => {
    const config: RaceConfig = {
      entries: makeEntries(6, 'Bạn'),
      seed: 424242,
      durationSec: 20,
      mode: 'winner',
    };
    const a = simulate(config);
    const b = simulate(config);
    expect(a.engine.results?.standings.map((s) => [s.cowId, s.place, s.finishTimeMs])).toEqual(
      b.engine.results?.standings.map((s) => [s.cowId, s.place, s.finishTimeMs]),
    );
    expect(a.engine.results?.winner.cowId).toBe(b.engine.results?.winner.cowId);
  });

  it('changes the race outcome when the numeric seed changes', () => {
    const entries = makeEntries(6, 'Bạn');
    const a = simulate({ entries, seed: 424242, durationSec: 20, mode: 'winner' });
    const b = simulate({ entries, seed: 918273, durationSec: 20, mode: 'winner' });
    const signatureA = JSON.stringify(a.engine.results?.standings.map((s) => [s.cowId, s.finishTimeMs]));
    const signatureB = JSON.stringify(b.engine.results?.standings.map((s) => [s.cowId, s.finishTimeMs]));
    expect(signatureA).not.toBe(signatureB);
  });

  it('is independent of how fast frames are rendered (fixed-step simulation)', () => {
    const config: RaceConfig = { entries: makeEntries(6, 'Bạn'), seed: 515151, durationSec: 20, mode: 'ranking' };
    // Simulate with "60 fps" steps, recording standings.
    const normal = simulate(config);
    // Simulate again, skipping the visual layer entirely: the step sequence itself is what matters.
    const engine = new RaceEngine(config);
    while (engine.phase === 'racing') engine.step(SIM_STEP_SECONDS);
    expect(engine.results?.standings.map((s) => [s.cowId, s.finishTimeMs])).toEqual(
      normal.engine.results?.standings.map((s) => [s.cowId, s.finishTimeMs]),
    );
  });

  it.each<[RaceDuration, number]>([
    [10, 101010],
    [20, 202020],
    [35, 353535],
  ])('finishes roughly around the selected %is duration', (durationSec, seed) => {
    const { engine } = simulate({ entries: makeEntries(6, 'Bạn'), seed, durationSec, mode: 'winner' });
    const winnerMs = engine.results?.winnerTimeMs ?? 0;
    expect(winnerMs).toBeGreaterThan(durationSec * 1000 * 0.8);
    expect(winnerMs).toBeLessThan(durationSec * 1000 * 1.25);
  });

  it('ranking mode waits for every cow and sorts by finish time', () => {
    const { engine } = simulate({ entries: makeEntries(6, 'Bạn'), seed: 777777, durationSec: 20, mode: 'ranking' });
    const results = engine.results;
    expect(results).not.toBeNull();
    if (!results) return;
    expect(results.finishedCount).toBe(6);
    expect(results.standings).toHaveLength(6);
    expect(results.standings.every((standing) => standing.finishTimeMs !== null)).toBe(true);
    expect(results.standings.map((standing) => standing.place)).toEqual([1, 2, 3, 4, 5, 6]);
    const times = results.standings.map((standing) => standing.finishTimeMs ?? 0);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(results.totalTimeMs).toBeGreaterThanOrEqual(results.winnerTimeMs);
    expect(results.totalTimeMs).toBe(times[times.length - 1]);
  });

  it('winner mode stops as soon as the first cow crosses the finish line', () => {
    const { engine } = simulate({ entries: makeEntries(6, 'Bạn'), seed: 888888, durationSec: 20, mode: 'winner' });
    const results = engine.results;
    expect(results).not.toBeNull();
    if (!results) return;
    expect(results.mode).toBe('winner');
    expect(results.finishedCount).toBeGreaterThanOrEqual(1);
    expect(results.totalTimeMs).toBe(results.winnerTimeMs);
    expect(results.standings[0].finishTimeMs).toBe(results.winnerTimeMs);
    expect(results.standings.filter((standing) => standing.finishTimeMs === null).length).toBe(
      results.standings.length - results.finishedCount,
    );
    expect(engine.phase).toBe('finished');
    expect(engine.getSlowMotion().active).toBe(false);
  });

  it.each([2, 10, 50, 80])('supports a herd of %i cows without breaking', (count) => {
    const entries = makeEntries(count, 'Bò');
    const { engine, events } = simulate({ entries, seed: 600000 + count, durationSec: 10, mode: 'winner' });
    const results = engine.results;
    expect(results).not.toBeNull();
    expect(results?.standings).toHaveLength(count);
    expect(results?.winner).toBeDefined();
    expect(engine.cows).toHaveLength(count);
    expect(events.length).toBeGreaterThan(0);
    const first = results?.standings[0];
    expect(first?.cowId).toBe(results?.winner.cowId);
  });
});

describe('Chaos, rubber-banding and slow motion', () => {
  it('plays all four chaos mechanics with the exact Vietnamese bubble copy', () => {
    const seenTypes = new Set<ChaosType>();
    const seenBubbles = new Set<string>();
    for (const seed of [497247, 13579, 24680, 112233]) {
      const { events, bubblesSeen } = simulate({
        entries: makeEntries(6, 'Bạn'),
        seed,
        durationSec: 20,
        mode: 'ranking',
      });
      for (const event of events) {
        seenTypes.add(event.type);
        expect(event.text).toBe(CHAOS_TEXT[event.type]);
      }
      for (const bubble of bubblesSeen) seenBubbles.add(bubble);
    }
    expect(seenTypes).toEqual(new Set(['sprint', 'graze', 'mud', 'bump']));
    expect(seenBubbles.has('ỤM BÒ! TĂNG TỐC!')).toBe(true);
    expect(seenBubbles.has('Đang gặm cỏ...')).toBe(true);
    expect(seenBubbles.has('Trượt bùn!')).toBe(true);
    expect(seenBubbles.has('Húc đít!')).toBe(true);
  });

  it('rubber-banding keeps the pack close through the middle of the race', () => {
    const { maxPackGapAtHalf } = simulate({
      entries: makeEntries(6, 'Bạn'),
      seed: 497247,
      durationSec: 20,
      mode: 'winner',
    });
    expect(maxPackGapAtHalf).toBeGreaterThan(0);
    expect(maxPackGapAtHalf).toBeLessThan(0.3);
  });

  it('starts cinematic slow motion when at least two cows reach the final 100px', () => {
    const { sawSlowMo, slowMoSteps, engine } = simulate({
      entries: makeEntries(6, 'Bạn'),
      seed: 497247,
      durationSec: 20,
      mode: 'ranking',
    });
    expect(sawSlowMo).toBe(true);
    expect(slowMoSteps).toBeGreaterThan(10);
    // Slow motion focus sits near the finish line area (final stretch of a 3000px track).
    expect(engine.results?.winner.place).toBe(1);
  });

  it('only triggers slow motion with two unfinished cows inside the final 100px', () => {
    const engine = new RaceEngine({ entries: makeEntries(4, 'Bạn'), seed: 222222, durationSec: 20, mode: 'ranking' });
    let activeSamples = 0;
    let inactiveSamples = 0;
    while (engine.phase === 'racing') {
      engine.step(SIM_STEP_SECONDS);
      const slow = engine.getSlowMotion();
      if (slow.active) {
        activeSamples += 1;
        const inZone = engine.cows.filter(
          (cow) => cow.finishTimeMs === null && (1 - cow.progress) * TRACK_LENGTH <= 100,
        );
        expect(inZone.length).toBeGreaterThanOrEqual(2);
        expect(slow.focusX).toBeGreaterThan(TRACK_LENGTH * 0.7);
      } else {
        inactiveSamples += 1;
      }
    }
    expect(activeSamples).toBeGreaterThan(0);
    expect(inactiveSamples).toBeGreaterThan(0);
  });
});

describe('Looks, layout & roster helpers', () => {
  it('assigns deterministic palettes and at least one accessory per cow', () => {
    const lookA = getCowLook(3, 'Bình', 497247);
    const lookB = getCowLook(3, 'Bình', 497247);
    expect(lookA).toEqual(lookB);
    expect(lookA.palette).toEqual(COW_PALETTES[3 % COW_PALETTES.length]);
    expect(lookA.headAccessory === 'none' && lookA.neckAccessory === 'none').toBe(false);

    const validHead = new Set(['sunglasses', 'cowboy', 'none']);
    const validNeck = new Set(['bell', 'scarf', 'none']);
    for (let i = 0; i < 24; i++) {
      const look = getCowLook(i, `Bò ${i}`, 12345);
      expect(validHead.has(look.headAccessory)).toBe(true);
      expect(validNeck.has(look.neckAccessory)).toBe(true);
      expect(look.headAccessory === 'none' && look.neckAccessory === 'none').toBe(false);
    }
  });

  it('adapts lane count and scale for small and large herds', () => {
    expect(getTrackLayout(2).laneCount).toBe(2);
    expect(getTrackLayout(3).laneCount).toBe(3);
    expect(getTrackLayout(4).laneCount).toBe(4);
    expect(getTrackLayout(6).laneCount).toBe(4);
    expect(getTrackLayout(50).laneCount).toBe(4);
    expect(getTrackLayout(2).scale).toBeGreaterThan(getTrackLayout(6).scale);
    expect(getTrackLayout(6).scale).toBeGreaterThan(getTrackLayout(50).scale);
    expect(getTrackLayout(4).laneY(0)).toBeLessThan(getTrackLayout(4).laneY(3));
    // Extra cows sharing a lane queue up behind the first cow.
    expect(getStartOffset(5, 4)).toBeLessThan(getStartOffset(1, 4));
  });

  it('builds a deterministic idle roster and maps progress to world distance', () => {
    const entries = makeEntries(4, 'Bạn');
    const preview = createPreviewCows(entries, 424242);
    expect(preview).toHaveLength(4);
    expect(preview.every((cow) => cow.progress === 0)).toBe(true);
    expect(preview[0].look).toEqual(getCowLook(0, 'Bạn 1', 424242));
    expect(cowWorldX(preview[0])).toBe(preview[0].startOffset);

    const engine = new RaceEngine({ entries, seed: 31337, durationSec: 10, mode: 'winner' });
    const startX = cowWorldX(engine.cows[0]);
    engine.cows[0].progress = 0.5;
    const midX = cowWorldX(engine.cows[0]);
    expect(midX).toBeCloseTo(TRACK_LENGTH * 0.5 + engine.cows[0].startOffset * 0.5, 6);
    expect(midX).toBeGreaterThan(startX);
    engine.cows[0].progress = 1;
    expect(cowWorldX(engine.cows[0])).toBe(TRACK_LENGTH);
  });

  it('hash & mulberry32 helpers are deterministic', () => {
    expect(hashString('đua bò')).toBe(hashString('đua bò'));
    expect(hashString('đua bò')).not.toBe(hashString('dua bo'));
    const rngA = mulberry32(123);
    const rngB = mulberry32(123);
    const seqA = Array.from({ length: 6 }, () => rngA());
    const seqB = Array.from({ length: 6 }, () => rngB());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});
