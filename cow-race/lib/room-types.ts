import type { CowEntry, RaceDuration, RaceMode, RaceResults } from './types';

export type RoomPhase = 'idle' | 'countdown' | 'racing' | 'finished';
export type ParticipantRole = 'host' | 'viewer';

export interface PresenceParticipant {
  clientId: string;
  role: ParticipantRole;
  joinedAt: number;
}

/** Payload for the `RACE_START` broadcast event. */
export interface WatchPartyRacePayload {
  raceId: string;
  roomId: string;
  hostId: string;
  seed: number;
  cows: CowEntry[];
  durationSec: RaceDuration;
  mode: RaceMode;
  removeWinner: boolean;
  /** Host clock epoch ms when the countdown hits GO ("ỤM BÒ!"). */
  startAt: number;
  /** Host clock epoch ms when the payload was created. */
  sentAt: number;
}

/** Payload for the `HOST_SYNC` broadcast event (full authoritative room state). */
export interface HostSyncPayload {
  roomId: string;
  hostId: string;
  /** Monotonic-ish revision (host timestamp) so viewers ignore out-of-order packets. */
  rev: number;
  /** Host clock epoch ms when this sync was sent (used to align countdown / late joiners). */
  hostNow: number;
  phase: RoomPhase;
  cows: CowEntry[];
  durationSec: RaceDuration;
  mode: RaceMode;
  removeWinner: boolean;
  race: WatchPartyRacePayload | null;
  results: RaceResults | null;
}

export interface RequestSyncPayload {
  from: string;
}

export const ROOM_EVENTS = {
  hostSync: 'HOST_SYNC',
  raceStart: 'RACE_START',
  requestSync: 'REQUEST_SYNC',
} as const;

export const COUNTDOWN_MS = 3000;
export const ROOM_CHANNEL_PREFIX = 'cow-race-room:';

export function roomChannelName(roomId: string): string {
  return `${ROOM_CHANNEL_PREFIX}${roomId}`;
}

/**
 * Convert the host's absolute `startAt` timestamp into a local target using
 * the host's own countdown lead (`startAt - sentAt`), so small clock skew
 * between devices never shifts a viewer's 3-2-1 countdown.
 */
export function localStartAtFromRaceStart(
  payload: Pick<WatchPartyRacePayload, 'startAt' | 'sentAt'>,
  receivedAt: number,
): number {
  const rawLead = payload.startAt - payload.sentAt;
  const lead = Number.isFinite(rawLead) ? Math.max(0, Math.min(15000, rawLead)) : COUNTDOWN_MS;
  return receivedAt + lead;
}

/**
 * For late joiners reading a HOST_SYNC snapshot: compute the local GO target
 * from how long ago the race started on the host clock (negative offset means
 * the race is already in progress and the canvas should catch up).
 */
export function localStartAtFromHostSync(
  race: Pick<WatchPartyRacePayload, 'startAt'>,
  hostNow: number,
  receivedAt: number,
): number {
  const offset = Number.isFinite(hostNow) ? race.startAt - hostNow : COUNTDOWN_MS;
  return receivedAt + offset;
}

/** Milliseconds (host clock) since the countdown reached GO; may be negative. */
export function elapsedSinceGoMs(
  race: Pick<WatchPartyRacePayload, 'startAt'>,
  hostNow: number,
): number {
  return Number.isFinite(hostNow) ? hostNow - race.startAt : -COUNTDOWN_MS;
}
