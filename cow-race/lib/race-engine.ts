/**
 * Deterministic 2D cow-race simulation.
 *
 * The engine is intentionally pure TypeScript (no DOM/Canvas access) so the
 * exact same seed + entries + duration always produces the same chaos and the
 * same winner on every device. Rendering and audio live in RaceCanvas.
 */

export const TRACK_LENGTH = 3000;
export const TRACK_TOP = 238;
export const TRACK_BOTTOM = 708;
export const SIM_STEP_SECONDS = 1 / 60;
/** Final stretch that triggers the cinematic slow-motion zoom. */
export const FINAL_SLOWMO_PX = 100;
/** Rubber-banding is disabled once the leader enters the final 20%. */
export const RUBBER_BAND_END_PROGRESS = 0.8;

export type RaceDuration = 10 | 20 | 35;
export type RaceMode = 'winner' | 'ranking';
export type CowAction = 'run' | 'sprint' | 'graze' | 'mud';
export type ChaosType = 'sprint' | 'graze' | 'mud' | 'bump';
export type HeadAccessory = 'sunglasses' | 'cowboy' | 'none';
export type NeckAccessory = 'bell' | 'scarf' | 'none';

export interface CowEntry {
  id: string;
  name: string;
}

export interface RaceConfig {
  entries: CowEntry[];
  seed: number;
  durationSec: RaceDuration;
  mode: RaceMode;
}

export interface CowPalette {
  name: string;
  base: string;
  spot: string;
  spotAlt: string;
  snout: string;
  cheek: string;
  horn: string;
  hoof: string;
  accent: string;
}

export const COW_PALETTES: CowPalette[] = [
  {
    name: 'Bò sữa đen trắng',
    base: '#fffaf1',
    spot: '#2f3142',
    spotAlt: '#565a72',
    snout: '#ffb3c2',
    cheek: '#ff8fa6',
    horn: '#f2dfb3',
    hoof: '#3a2c26',
    accent: '#ff6f86',
  },
  {
    name: 'Bò nâu caramel',
    base: '#c98a57',
    spot: '#f6e2c2',
    spotAlt: '#9c6138',
    snout: '#ffc2a8',
    cheek: '#e87f6c',
    horn: '#f6e6c4',
    hoof: '#4a2c1d',
    accent: '#f59e0b',
  },
  {
    name: 'Bò vàng nắng',
    base: '#f6c85f',
    spot: '#fff3c9',
    spotAlt: '#e0a52f',
    snout: '#ffb199',
    cheek: '#ff866b',
    horn: '#fff1c9',
    hoof: '#5a3b1d',
    accent: '#ff8a3d',
  },
  {
    name: 'Bò hồng xanh',
    base: '#ffd3e6',
    spot: '#7cc8ff',
    spotAlt: '#ff9ccf',
    snout: '#ffe0ea',
    cheek: '#ff7ea8',
    horn: '#f7e9ff',
    hoof: '#48506e',
    accent: '#4f8ff7',
  },
  {
    name: 'Bò bạc hà tím',
    base: '#c9f0dd',
    spot: '#8e7dff',
    spotAlt: '#62c8a2',
    snout: '#ffc9d8',
    cheek: '#ff8fb0',
    horn: '#f5edff',
    hoof: '#3e3a60',
    accent: '#7c5cff',
  },
  {
    name: 'Bò kem xanh ngọc',
    base: '#fff0d1',
    spot: '#4fb8a6',
    spotAlt: '#ffb35c',
    snout: '#ffc2b0',
    cheek: '#ff967a',
    horn: '#f9ead0',
    hoof: '#433528',
    accent: '#18a999',
  },
  {
    name: 'Bò xanh trời',
    base: '#cfe9ff',
    spot: '#3f7fe8',
    spotAlt: '#fff4c7',
    snout: '#ffc6d4',
    cheek: '#ff8daa',
    horn: '#f6f1e4',
    hoof: '#36425c',
    accent: '#2f6fe0',
  },
  {
    name: 'Bò đỏ gạch',
    base: '#ffd9c7',
    spot: '#d9533f',
    spotAlt: '#ffe9b0',
    snout: '#ffe0d4',
    cheek: '#ff7a6b',
    horn: '#fff0d1',
    hoof: '#51281d',
    accent: '#e0553d',
  },
];

export interface CowLook {
  paletteIndex: number;
  palette: CowPalette;
  headAccessory: HeadAccessory;
  neckAccessory: NeckAccessory;
}

export const CHAOS_TEXT: Record<ChaosType, string> = {
  sprint: 'ỤM BÒ! TĂNG TỐC!',
  graze: 'Đang gặm cỏ...',
  mud: 'Trượt bùn!',
  bump: 'Húc đít!',
};

export function hashString(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getCowLook(index: number, name: string, seed: number): CowLook {
  const paletteIndex = ((index % COW_PALETTES.length) + COW_PALETTES.length) % COW_PALETTES.length;
  const rng = mulberry32(hashString(`${seed}:look:${index}:${name}`));
  const headRoll = rng();
  const neckRoll = rng();
  let headAccessory: HeadAccessory = headRoll < 0.38 ? 'sunglasses' : headRoll < 0.68 ? 'cowboy' : 'none';
  let neckAccessory: NeckAccessory = neckRoll < 0.36 ? 'bell' : neckRoll < 0.68 ? 'scarf' : 'none';
  if (headAccessory === 'none' && neckAccessory === 'none') {
    neckAccessory = 'bell';
  } else if (headAccessory === 'sunglasses' && neckAccessory === 'none' && neckRoll > 0.78) {
    neckAccessory = 'scarf';
  }
  return {
    paletteIndex,
    palette: COW_PALETTES[paletteIndex],
    headAccessory,
    neckAccessory,
  };
}

export interface TrackLayout {
  laneCount: number;
  scale: number;
  laneY: (lane: number) => number;
}

/** Adaptive lane layout: 2-4 cows get their own lane; bigger herds share 4 lanes. */
export function getTrackLayout(count: number): TrackLayout {
  const n = Math.max(1, count);
  const laneCount = Math.min(n, 4);
  let scale: number;
  if (n <= 2) scale = 1.1;
  else if (n === 3) scale = 1.0;
  else if (n === 4) scale = 0.9;
  else if (n <= 6) scale = 0.86;
  else if (n <= 12) scale = 0.8;
  else if (n <= 24) scale = 0.71;
  else if (n <= 48) scale = 0.62;
  else scale = 0.54;

  const topY = laneCount <= 2 ? 468 : laneCount === 3 ? 444 : 424;
  const bottomY = 656;
  const laneY = (lane: number) => {
    if (laneCount <= 1) return 545;
    const t = Math.max(0, Math.min(1, lane / (laneCount - 1)));
    return topY + (bottomY - topY) * t;
  };
  return { laneCount, scale, laneY };
}

/** Horizontal stagger for cows sharing a lane so large herds queue up nicely. */
export function getStartOffset(index: number, laneCount: number): number {
  const slot = Math.floor(index / Math.max(1, laneCount));
  return -58 - slot * 122 - (index % 2 === 0 ? 0 : 24);
}

export function cowYJitter(index: number): number {
  return (((index * 17) % 9) - 4) * 1.05;
}

export interface ScheduledEvent {
  atMs: number;
  type: 'sprint' | 'graze' | 'mud';
  durationMs: number;
  speedMul: number;
}

export interface BubbleState {
  text: string;
  kind: ChaosType;
  remainingMs: number;
  totalMs: number;
}

export interface CowState {
  id: string;
  name: string;
  index: number;
  look: CowLook;

  lane: number;
  laneY: number;
  yJitter: number;
  startOffset: number;
  scale: number;

  /** 0 -> start line, 1 -> finish line. */
  progress: number;
  /** Progress units per simulated second at normal pace. */
  baseSpeed: number;

  action: CowAction;
  actionRemaining: number;
  actionTotal: number;
  actionSpeed: number;
  bubble: BubbleState | null;

  bumpFlash: number;
  bumpCooldown: number;
  rubberCooldown: number;
  nextRubberCheck: number;

  scheduled: ScheduledEvent[];
  nextEventIndex: number;

  finishTimeMs: number | null;
  place: number | null;

  /** Per-cow deterministic PRNG (used for dynamic rubber-band/bump rolls). */
  rng: () => number;
}

export interface RaceEvent {
  type: ChaosType;
  cowId: string;
  targetCowId?: string;
  text: string;
}

export interface RaceStanding {
  cowId: string;
  name: string;
  index: number;
  place: number;
  finishTimeMs: number | null;
  progress: number;
  look: CowLook;
}

export interface RaceResults {
  seed: number;
  durationSec: RaceDuration;
  mode: RaceMode;
  totalTimeMs: number;
  winnerTimeMs: number;
  finishedCount: number;
  standings: RaceStanding[];
  winner: RaceStanding;
}

export interface SlowMotionInfo {
  active: boolean;
  focusX: number;
  focusY: number;
}

export type EnginePhase = 'racing' | 'finished';

function clampDuration(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** World x for rendering a cow at its current progress. */
export function cowWorldX(cow: CowState): number {
  if (cow.finishTimeMs !== null && cow.place !== null) {
    const cruise = 52 + ((cow.place - 1) % 5) * 30;
    return TRACK_LENGTH + cruise;
  }
  const progress = Math.max(0, cow.progress);
  const clamped = Math.min(1, progress);
  return progress * TRACK_LENGTH + cow.startOffset * (1 - clamped);
}

/** Roster used by the idle "line-up" scene on the canvas. */
export function createPreviewCows(entries: CowEntry[], seed: number): CowState[] {
  const layout = getTrackLayout(entries.length);
  return entries.map((entry, index) => {
    const lane = index % layout.laneCount;
    const yJitter = cowYJitter(index);
    return {
      id: entry.id,
      name: entry.name,
      index,
      look: getCowLook(index, entry.name, seed),
      lane,
      laneY: layout.laneY(lane),
      yJitter,
      startOffset: getStartOffset(index, layout.laneCount),
      scale: layout.scale,
      progress: 0,
      baseSpeed: 0,
      action: 'run',
      actionRemaining: 0,
      actionTotal: 0,
      actionSpeed: 1,
      bubble: null,
      bumpFlash: 0,
      bumpCooldown: 0,
      rubberCooldown: 0,
      nextRubberCheck: 0,
      scheduled: [],
      nextEventIndex: 0,
      finishTimeMs: null,
      place: null,
      rng: () => 0.5,
    };
  });
}

export class RaceEngine {
  readonly config: RaceConfig;
  readonly layout: TrackLayout;
  readonly cows: CowState[];
  phase: EnginePhase = 'racing';
  raceTimeMs = 0;
  results: RaceResults | null = null;

  private nextPlace = 1;
  private finishedOrder: string[] = [];
  private pendingEvents: RaceEvent[] = [];

  constructor(config: RaceConfig) {
    this.config = config;
    this.layout = getTrackLayout(config.entries.length);
    this.cows = config.entries.map((entry, index) => this.buildCow(entry, index));
  }

  private buildCow(entry: CowEntry, index: number): CowState {
    const durationSec = this.config.durationSec;
    const rng = mulberry32(hashString(`${this.config.seed}:sim:${index}:${entry.name}:${durationSec}`));
    const lane = index % this.layout.laneCount;
    const laneY = this.layout.laneY(lane);
    const yJitter = cowYJitter(index);

    // Slightly different natural paces, compensated by a global speed factor so
    // the winner usually crosses the line right around the chosen duration.
    const pace = 0.95 + rng() * 0.1;
    const baseSpeed = (1 / (durationSec * 1.12)) * pace;

    const types: Array<'sprint' | 'graze' | 'mud'> = ['sprint', 'graze', 'mud'];
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    const eventCount = durationSec >= 20 ? (rng() < 0.55 ? 3 : 2) : 2;
    const scheduled: ScheduledEvent[] = [];
    for (let k = 0; k < eventCount; k++) {
      const type = types[k % types.length];
      const windowStart = 0.11 + (k / eventCount) * 0.6;
      const windowSpan = 0.6 / eventCount;
      const atFrac = windowStart + (0.15 + rng() * 0.7) * windowSpan;
      const atMs = atFrac * durationSec * 1000;

      let durationMs: number;
      let speedMul: number;
      if (type === 'sprint') {
        durationMs = clampDuration(durationSec * (0.065 + rng() * 0.02) * 1000, 700, 2200);
        speedMul = 1.55 + rng() * 0.2;
      } else if (type === 'graze') {
        durationMs = clampDuration(durationSec * (0.045 + rng() * 0.02) * 1000, 450, 1350);
        speedMul = 0;
      } else {
        durationMs = clampDuration(durationSec * (0.055 + rng() * 0.02) * 1000, 580, 1600);
        speedMul = 0.4 + rng() * 0.12;
      }
      scheduled.push({ atMs, type, durationMs, speedMul });
    }
    scheduled.sort((a, b) => a.atMs - b.atMs);

    return {
      id: entry.id,
      name: entry.name,
      index,
      look: getCowLook(index, entry.name, this.config.seed),
      lane,
      laneY,
      yJitter,
      startOffset: getStartOffset(index, this.layout.laneCount),
      scale: this.layout.scale,
      progress: 0,
      baseSpeed,
      action: 'run',
      actionRemaining: 0,
      actionTotal: 0,
      actionSpeed: 1,
      bubble: null,
      bumpFlash: 0,
      bumpCooldown: 700 + rng() * 1100,
      rubberCooldown: 0,
      nextRubberCheck: 500 + rng() * 700,
      scheduled,
      nextEventIndex: 0,
      finishTimeMs: null,
      place: null,
      rng,
    };
  }

  /** Advances the simulation by one fixed timestep (use 1/60s). */
  step(dt: number): void {
    if (this.phase !== 'racing') return;
    const dtMs = dt * 1000;
    this.raceTimeMs += dtMs;
    const durationMs = this.config.durationSec * 1000;

    // 1. Tick down timers (actions, bubbles, bump flash / cooldowns).
    for (const cow of this.cows) {
      if (cow.finishTimeMs !== null) continue;
      if (cow.action !== 'run') {
        cow.actionRemaining -= dtMs;
        if (cow.actionRemaining <= 0) {
          cow.action = 'run';
          cow.actionRemaining = 0;
          cow.actionSpeed = 1;
        }
      }
      if (cow.bubble) {
        cow.bubble.remainingMs -= dtMs;
        if (cow.bubble.remainingMs <= 0) cow.bubble = null;
      }
      cow.bumpFlash = Math.max(0, cow.bumpFlash - dtMs);
      cow.bumpCooldown = Math.max(0, cow.bumpCooldown - dtMs);
      cow.rubberCooldown = Math.max(0, cow.rubberCooldown - dtMs);
    }

    let leaderProgress = 0;
    for (const cow of this.cows) {
      if (cow.finishTimeMs === null && cow.progress > leaderProgress) {
        leaderProgress = cow.progress;
      }
    }

    // 2. Fire pre-scripted personal chaos events once the cow is free to react.
    for (const cow of this.cows) {
      if (cow.finishTimeMs !== null) continue;
      if (leaderProgress >= 0.83) {
        // Keep the final 20% clean for the sprint to the line; clear leftovers.
        cow.nextEventIndex = cow.scheduled.length;
        continue;
      }
      while (
        cow.nextEventIndex < cow.scheduled.length &&
        this.raceTimeMs >= cow.scheduled[cow.nextEventIndex].atMs
      ) {
        if (cow.action !== 'run') break;
        const event = cow.scheduled[cow.nextEventIndex];
        cow.nextEventIndex += 1;
        this.startAction(cow, event.type, event.durationMs, event.speedMul);
      }
    }

    // 3. Rubber-banding: trailing cows get occasional sprint boosts and a
    // gentle continuous catch-up factor until the leader reaches the final 20%.
    if (leaderProgress < RUBBER_BAND_END_PROGRESS) {
      const sprintMs = clampDuration(this.config.durationSec * 0.06 * 1000, 650, 1700);
      for (const cow of this.cows) {
        if (cow.finishTimeMs !== null || cow.action !== 'run' || cow.rubberCooldown > 0) continue;
        const gap = leaderProgress - cow.progress;
        if (gap < 0.022) continue;
        if (this.raceTimeMs < cow.nextRubberCheck) continue;
        cow.nextRubberCheck = this.raceTimeMs + 520 + cow.rng() * 680;
        if (cow.rng() < 0.58) {
          this.startAction(cow, 'sprint', sprintMs, 1.5 + cow.rng() * 0.12);
          cow.rubberCooldown = sprintMs + 900;
        }
      }
    }

    // 4. Integrate movement.
    for (const cow of this.cows) {
      if (cow.finishTimeMs !== null) continue;
      let multiplier = 1;
      if (cow.action === 'sprint') multiplier = cow.actionSpeed;
      else if (cow.action === 'graze') multiplier = 0;
      else if (cow.action === 'mud') multiplier = cow.actionSpeed;

      if (
        leaderProgress < RUBBER_BAND_END_PROGRESS &&
        cow.action === 'run' &&
        cow.progress < leaderProgress
      ) {
        const gap = leaderProgress - cow.progress;
        multiplier *= 1 + Math.min(0.3, Math.max(0, gap) * 2.0);
      }

      cow.progress = Math.min(1.06, cow.progress + cow.baseSpeed * multiplier * dt);
    }

    // 5. "Húc đít!" — close pack neighbours occasionally bump the cow ahead.
    let bumpsThisStep = 0;
    const running = this.cows
      .filter((cow) => cow.finishTimeMs === null)
      .sort((a, b) => b.progress - a.progress || a.index - b.index);
    for (let i = 0; i < running.length - 1 && bumpsThisStep < 2; i++) {
      const ahead = running[i];
      const behind = running[i + 1];
      const gap = ahead.progress - behind.progress;
      if (gap < 0 || gap > 0.018) continue;
      if (behind.bumpCooldown > 0) continue;
      if (behind.action === 'graze' || behind.action === 'mud') continue;
      if (behind.rng() < dt * 0.85) {
        ahead.progress = Math.min(1.06, ahead.progress + 0.004);
        behind.progress = Math.min(1.06, behind.progress + 0.0006);
        behind.bumpFlash = 520;
        ahead.bumpFlash = 360;
        behind.bumpCooldown = 3100 + behind.rng() * 2100;
        behind.bubble = {
          text: CHAOS_TEXT.bump,
          kind: 'bump',
          remainingMs: 900,
          totalMs: 900,
        };
        this.pendingEvents.push({
          type: 'bump',
          cowId: behind.id,
          targetCowId: ahead.id,
          text: CHAOS_TEXT.bump,
        });
        bumpsThisStep += 1;
      }
    }

    // 6. Finish-line crossings (all cows crossing on the same step are ranked
    // by how far they overshot the line).
    const crossed = this.cows
      .filter((cow) => cow.finishTimeMs === null && cow.progress >= 1)
      .sort((a, b) => b.progress - a.progress || a.index - b.index);
    for (const cow of crossed) {
      cow.progress = 1;
      cow.finishTimeMs = this.raceTimeMs;
      cow.place = this.nextPlace;
      this.nextPlace += 1;
      this.finishedOrder.push(cow.id);
      cow.action = 'run';
      cow.actionRemaining = 0;
      cow.actionSpeed = 1;
      cow.bubble = null;
      cow.bumpFlash = 0;
    }

    if (this.config.mode === 'winner' && this.finishedOrder.length > 0) {
      this.finishRace();
      return;
    }
    if (this.config.mode === 'ranking' && this.finishedOrder.length === this.cows.length) {
      this.finishRace();
      return;
    }
    if (this.raceTimeMs >= durationMs * 2.5) {
      // Safety valve for pathological boards (should not happen in practice).
      this.finishRace();
    }
  }

  private startAction(
    cow: CowState,
    type: 'sprint' | 'graze' | 'mud',
    durationMs: number,
    speedMul: number,
  ): void {
    cow.action = type;
    cow.actionRemaining = durationMs;
    cow.actionTotal = durationMs;
    cow.actionSpeed = speedMul;
    cow.bubble = {
      text: CHAOS_TEXT[type],
      kind: type,
      remainingMs: durationMs + 280,
      totalMs: durationMs + 280,
    };
    this.pendingEvents.push({ type, cowId: cow.id, text: CHAOS_TEXT[type] });
  }

  private finishRace(): void {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    const finishers = this.cows
      .filter((cow) => cow.finishTimeMs !== null)
      .sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0));
    const rest = this.cows
      .filter((cow) => cow.finishTimeMs === null)
      .sort((a, b) => b.progress - a.progress || a.index - b.index);
    const ordered = [...finishers, ...rest];
    const standings: RaceStanding[] = ordered.map((cow, i) => ({
      cowId: cow.id,
      name: cow.name,
      index: cow.index,
      place: i + 1,
      finishTimeMs: cow.finishTimeMs,
      progress: cow.progress,
      look: cow.look,
    }));
    const winner = standings[0];
    this.results = {
      seed: this.config.seed,
      durationSec: this.config.durationSec,
      mode: this.config.mode,
      totalTimeMs: this.raceTimeMs,
      winnerTimeMs: winner.finishTimeMs ?? this.raceTimeMs,
      finishedCount: finishers.length,
      standings,
      winner,
    };
  }

  /** Call once per frame after stepping to consume newly triggered chaos events. */
  drainEvents(): RaceEvent[] {
    if (this.pendingEvents.length === 0) return [];
    const drained = this.pendingEvents;
    this.pendingEvents = [];
    return drained;
  }

  getSlowMotion(): SlowMotionInfo {
    if (this.phase !== 'racing') return { active: false, focusX: 0, focusY: 0 };
    const unfinished = this.cows
      .filter((cow) => cow.finishTimeMs === null)
      .sort((a, b) => b.progress - a.progress || a.index - b.index);
    const inZone = unfinished.filter((cow) => (1 - cow.progress) * TRACK_LENGTH <= FINAL_SLOWMO_PX);
    if (inZone.length < 2) return { active: false, focusX: 0, focusY: 0 };
    const focusCows = unfinished.slice(0, Math.min(3, unfinished.length));
    let sumX = 0;
    let sumY = 0;
    for (const cow of focusCows) {
      sumX += cowWorldX(cow);
      sumY += cow.laneY + cow.yJitter;
    }
    return {
      active: true,
      focusX: sumX / focusCows.length + 64,
      focusY: sumY / focusCows.length,
    };
  }
}

/** Suggested simulation step count for a given real-time delta (unclamped helper). */
export function stepsForDelta(dtSeconds: number): number {
  return Math.max(0, Math.floor(dtSeconds / SIM_STEP_SECONDS + 1e-9));
}
