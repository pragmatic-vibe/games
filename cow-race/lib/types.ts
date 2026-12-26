import type { CowEntry, RaceDuration, RaceMode, RaceResults } from './race-engine';

export type { CowEntry, RaceDuration, RaceMode, RaceResults };

export interface RaceSetupSnapshot {
  entries: CowEntry[];
  seed: number;
  durationSec: RaceDuration;
  mode: RaceMode;
  /** Local epoch ms when the synchronized countdown reaches "ỤM BÒ!" (GO). */
  startAt?: number;
  /** Room race identifier used to dedupe host sync / reconnect catch-up. */
  raceId?: string;
}

export type RaceStatus = 'idle' | 'countdown' | 'racing' | 'finished';

export interface ActiveRace {
  runId: number;
  config: RaceSetupSnapshot;
}
