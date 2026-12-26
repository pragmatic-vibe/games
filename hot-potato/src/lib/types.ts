export const CHALLENGE_IDS = [
  // Group A: Brain Traps & Reflexes
  'math',
  'stroop',
  'reverse_instruction',
  'fake_math',
  'runaway_button',
  'emoji_count',
  'odd_emoji',
  'wire_cut',
  'number_order',
  'unscramble_word',
  // Group B: Speed Tapping & Touch Control
  'rapid_tap',
  'panic_slider',
  'hold_button',
  'scratch_reveal',
  'quick_typing',
  // Group C: Dexterity & Timing
  'stop_the_bar',
  'pump_balloon',
  'whack_a_bug',
  'vault_dial',
  'steady_tilt',
  // Group D: Flash Memory & Eagle Eyes
  'flash_memory',
  'missing_item',
  'quick_maze',
  'upside_down_read',
  'shadow_match',
  // Group E: Vietnamese Wordplay & Trivia
  'rapid_true_false',
  'pair_match',
  'no_tone_trap',
  'category_imposter',
  'letter_count',
  // Group F: Social Panic & Party Chaos
  'forced_rps',
  'alarm_snooze',
  'charge_battery',
  'target_pass',
  'clean_mud',
] as const;

export type ChallengeType = (typeof CHALLENGE_IDS)[number];
export type ChallengeDifficulty = 'easy' | 'wild';
export type ChallengeMode = 'mixed' | 'easy' | 'wild';
export type ChallengeGroupId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type ColorKey = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'pink' | 'orange' | 'white' | 'black';
export type WireColor = 'red' | 'blue' | 'yellow';
export type RpsMove = 'rock' | 'paper' | 'scissors';
export type ToneKey = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export interface MathChallenge {
  type: 'math';
  prompt: string;
  choices: string[];
  correctIndex: number;
}
export interface StroopChallenge {
  type: 'stroop';
  word: string;
  inkKey: ColorKey;
  bgKey: ColorKey;
  ask: 'ink' | 'background';
  choices: ColorKey[];
  correctIndex: number;
}
export interface ReverseInstructionChallenge {
  type: 'reverse_instruction';
  mainText: string;
  finePrint: string;
  buttons: { id: string; label: string; tone: ToneKey }[];
  correctId: string;
}
export interface FakeMathChallenge {
  type: 'fake_math';
  question: string;
  choices: string[];
  correctIndex: number;
  explain: string;
}
export interface RunawayButtonChallenge {
  type: 'runaway_button';
  prompt: string;
  label: string;
  dodges: number;
  hint: string;
}
export interface EmojiCountChallenge {
  type: 'emoji_count';
  target: string;
  decoys: string[];
  grid: string[];
  count: number;
  choices: number[];
  correctIndex: number;
}
export interface OddEmojiChallenge {
  type: 'odd_emoji';
  base: string;
  odd: string;
  oddIndex: number;
  prompt: string;
}
export interface WireCutChallenge {
  type: 'wire_cut';
  riddle: string;
  safeColor: WireColor;
  wires: { color: WireColor; label: string; hex: string }[];
}
export interface NumberOrderChallenge {
  type: 'number_order';
  numbers: number[];
  prompt: string;
}
export interface UnscrambleWordChallenge {
  type: 'unscramble_word';
  answer: string;
  hint: string;
  tiles: { id: string; ch: string }[];
}
export interface RapidTapChallenge {
  type: 'rapid_tap';
  targetTaps: number;
  label: string;
  prompt: string;
  emoji: string;
}
export interface PanicSliderChallenge {
  type: 'panic_slider';
  zoneStart: number;
  zoneEnd: number;
  holdMs: number;
  prompt: string;
}
export interface HoldButtonChallenge {
  type: 'hold_button';
  holdMs: number;
  label: string;
  prompt: string;
}
export interface ScratchRevealChallenge {
  type: 'scratch_reveal';
  rubsNeeded: number;
  revealLabel: string;
  prompt: string;
  hiddenEmoji: string;
}
export interface QuickTypingChallenge {
  type: 'quick_typing';
  phrase: string;
  tiles: { id: string; word: string }[];
  prompt: string;
}
export interface StopTheBarChallenge {
  type: 'stop_the_bar';
  zoneStart: number;
  zoneEnd: number;
  speedPctPerSec: number;
  label: string;
  prompt: string;
}
export interface PumpBalloonChallenge {
  type: 'pump_balloon';
  safeMin: number;
  safeMax: number;
  prompt: string;
  balloonEmoji: string;
  popPhrase: string;
}
export interface WhackABugChallenge {
  type: 'whack_a_bug';
  bug: string;
  prompt: string;
  hitsNeeded: number;
  spots: number;
}
export interface VaultDialChallenge {
  type: 'vault_dial';
  start: number;
  target: number;
  step: number;
  min: number;
  max: number;
  prompt: string;
}
export interface SteadyTiltChallenge {
  type: 'steady_tilt';
  holdMs: number;
  tolerance: number;
  prompt: string;
}
export interface FlashMemoryChallenge {
  type: 'flash_memory';
  digits: number[];
  showMs: number;
  keypad: number[];
}
export interface MissingItemChallenge {
  type: 'missing_item';
  shown: string[];
  remaining: string[];
  missing: string;
  choices: string[];
  correctIndex: number;
  showMs: number;
}
export interface QuickMazeChallenge {
  type: 'quick_maze';
  path: number[];
  showMs: number;
  prompt: string;
}
export interface UpsideDownReadChallenge {
  type: 'upside_down_read';
  word: string;
  choices: string[];
  correctIndex: number;
  prompt: string;
}
export interface ShadowMatchChallenge {
  type: 'shadow_match';
  answer: string;
  choices: string[];
  correctIndex: number;
  hint: string;
}
export interface RapidTrueFalseChallenge {
  type: 'rapid_true_false';
  statement: string;
  correct: boolean;
  explain: string;
}
export interface PairMatchChallenge {
  type: 'pair_match';
  prompt: string;
  choices: string[];
  correctIndex: number;
}
export interface NoToneTrapChallenge {
  type: 'no_tone_trap';
  raw: string;
  hint: string;
  choices: string[];
  correctIndex: number;
}
export interface CategoryImposterChallenge {
  type: 'category_imposter';
  items: string[];
  oddIndex: number;
  explain: string;
}
export interface LetterCountChallenge {
  type: 'letter_count';
  phrase: string;
  letter: string;
  count: number;
  choices: number[];
  correctIndex: number;
  note: string;
}
export interface ForcedRpsChallenge {
  type: 'forced_rps';
  botMove: RpsMove;
  rule: 'win' | 'lose';
  correctMove: RpsMove;
  prompt: string;
}
export interface AlarmSnoozeChallenge {
  type: 'alarm_snooze';
  timeLabel: string;
  buttons: { id: string; label: string; small: boolean; rotate: number; emoji: string }[];
  targetId: string;
  prompt: string;
}
export interface ChargeBatteryChallenge {
  type: 'charge_battery';
  startPct: number;
  endPct: number;
  stepPct: number;
  startSide: 'left' | 'right';
  leftLabel: string;
  rightLabel: string;
  prompt: string;
}
export interface TargetPassChallenge {
  type: 'target_pass';
  prompt: string;
}
export interface CleanMudChallenge {
  type: 'clean_mud';
  blobs: { id: string; x: number; y: number; size: number; emoji: string; rotate: number }[];
  revealLabel: string;
  prompt: string;
}

export type ChallengeData =
  | MathChallenge
  | StroopChallenge
  | ReverseInstructionChallenge
  | FakeMathChallenge
  | RunawayButtonChallenge
  | EmojiCountChallenge
  | OddEmojiChallenge
  | WireCutChallenge
  | NumberOrderChallenge
  | UnscrambleWordChallenge
  | RapidTapChallenge
  | PanicSliderChallenge
  | HoldButtonChallenge
  | ScratchRevealChallenge
  | QuickTypingChallenge
  | StopTheBarChallenge
  | PumpBalloonChallenge
  | WhackABugChallenge
  | VaultDialChallenge
  | SteadyTiltChallenge
  | FlashMemoryChallenge
  | MissingItemChallenge
  | QuickMazeChallenge
  | UpsideDownReadChallenge
  | ShadowMatchChallenge
  | RapidTrueFalseChallenge
  | PairMatchChallenge
  | NoToneTrapChallenge
  | CategoryImposterChallenge
  | LetterCountChallenge
  | ForcedRpsChallenge
  | AlarmSnoozeChallenge
  | ChargeBatteryChallenge
  | TargetPassChallenge
  | CleanMudChallenge;

export interface ChallengeInstance {
  id: string;
  type: ChallengeType;
  difficulty: ChallengeDifficulty;
  data: ChallengeData;
}

/* ------------------------------------------------------------------ */
/* Players, rooms & game state                                         */
/* ------------------------------------------------------------------ */

export type FusePresetId = 'fast' | 'medium' | 'tense';
export type GamePhase = 'lobby' | 'playing' | 'exploded' | 'gameover';

export const AVATARS = [
  '🐸',
  '🐯',
  '🐼',
  '🦊',
  '🐵',
  '🐮',
  '🐷',
  '🐔',
  '🦄',
  '🐙',
  '👽',
  '🤖',
  '👻',
  '😈',
  '🤠',
  '🥳',
] as const;

export const FUSE_PRESETS: Record<
  FusePresetId,
  { id: FusePresetId; label: string; rangeLabel: string; minMs: number; maxMs: number }
> = {
  fast: { id: 'fast', label: 'Nhanh', rangeLabel: '10–20s', minMs: 10_000, maxMs: 20_000 },
  medium: { id: 'medium', label: 'Vừa', rangeLabel: '15–35s', minMs: 15_000, maxMs: 35_000 },
  tense: { id: 'tense', label: 'Hồi hộp', rangeLabel: '20–50s', minMs: 20_000, maxMs: 50_000 },
};

export const CHALLENGE_MODES: Record<ChallengeMode, { id: ChallengeMode; label: string; description: string }> = {
  mixed: { id: 'mixed', label: 'Hỗn hợp tất cả', description: 'Cả 35 thử thách — không biết trước điều gì sẽ tới!' },
  easy: { id: 'easy', label: 'Dễ', description: 'Câu đố nhẹ nhàng, phản xạ vừa phải.' },
  wild: { id: 'wild', label: 'Siêu lầy', description: 'Thử thách khó, lầy lội và hỗn loạn hơn!' },
};

export interface Player {
  id: string;
  name: string;
  avatar: string;
  hearts: number;
  alive: boolean;
  isHost: boolean;
  /** Joined mid-game: watches this game and joins the next one. */
  spectator: boolean;
  joinedAt: number;
}

export interface RoomSettings {
  fusePreset: FusePresetId;
  challengeMode: ChallengeMode;
  punishmentsEnabled: boolean;
}

export interface BombState {
  roundId: string;
  roundNumber: number;
  holderId: string;
  /** Host clock epoch ms when the fuse was lit. */
  startedAt: number;
  /** Hidden fuse length — UI never shows the exact number, only tension. */
  fuseMs: number;
  passCount: number;
  challenge: ChallengeInstance;
}

export interface Punishment {
  id: string;
  emoji: string;
  text: string;
}

export interface ExplosionInfo {
  id: string;
  roundId: string;
  roundNumber: number;
  holderId: string;
  holderName: string;
  holderAvatar: string;
  punishment: Punishment | null;
  heartsLeft: number;
  eliminated: boolean;
  explodedAt: number;
}

export interface RoomState {
  roomId: string;
  hostId: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: Player[];
  game: BombState | null;
  explosion: ExplosionInfo | null;
  winnerId: string | null;
  roundCounter: number;
  rev: number;
  updatedAt: number;
}

export type Intent =
  | { type: 'join'; name: string; avatar: string }
  | { type: 'pass'; holderId: string; challengeId: string; targetId?: string }
  | { type: 'request_state' };

export interface IntentEnvelope {
  from: string;
  intent: Intent;
}

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 2;
export const START_HEARTS = 3;
export const MAX_NAME_LENGTH = 20;
