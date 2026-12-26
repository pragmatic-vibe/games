import { describe, expect, it } from 'vitest';

import {
  ALARM_SNOOZE_POOL,
  CHALLENGE_CATALOG,
  COLOR_META,
  EMOJI_FAMILIES,
  FAKE_MATH_POOL,
  HOLD_BUTTON_POOL,
  IMPOSTER_POOL,
  LETTER_COUNT_POOL,
  MISSING_ITEM_SETS,
  NO_TONE_POOL,
  ODD_EMOJI_PAIRS,
  PAIR_MATCH_POOL,
  QUICK_TYPING_POOL,
  RPS_META,
  RUNAWAY_POOL,
  ShuffleBag,
  TARGET_PASS_PROMPTS,
  TRUE_FALSE_POOL,
  UNSCRAMBLE_POOL,
  UPSIDE_DOWN_POOL,
  WIRE_POOL,
  challengePool,
  generateChallenge,
  shuffleWithRng,
  stripDiacritics,
} from './challenges';
import {
  CHALLENGE_IDS,
  type CategoryImposterChallenge,
  type EmojiCountChallenge,
  type LetterCountChallenge,
  type MathChallenge,
  type MissingItemChallenge,
  type QuickTypingChallenge,
  type UnscrambleWordChallenge,
} from './types';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Challenge catalog & pools', () => {
  it('contains all 35 unique challenge types with metadata and difficulty pools', () => {
    expect(CHALLENGE_IDS).toHaveLength(35);
    expect(new Set(CHALLENGE_IDS).size).toBe(35);
    for (const id of CHALLENGE_IDS) {
      expect(CHALLENGE_CATALOG[id]).toBeDefined();
      expect(CHALLENGE_CATALOG[id].type).toBe(id);
      expect(CHALLENGE_CATALOG[id].name.length).toBeGreaterThan(0);
    }
    const easy = challengePool('easy');
    const wild = challengePool('wild');
    expect(easy.length + wild.length).toBe(35);
    expect(easy.some((id) => wild.includes(id))).toBe(false);
    expect(challengePool('mixed')).toHaveLength(35);
    expect(easy.length).toBeGreaterThanOrEqual(15);
    expect(wild.length).toBeGreaterThanOrEqual(10);
  });

  it('keeps generous 15–25 item pools for trivia, word and emoji challenges', () => {
    const pools: Array<[string, unknown[]]> = [
      ['fake_math', FAKE_MATH_POOL],
      ['reverse_instruction', RUNAWAY_POOL],
      ['emoji_families', EMOJI_FAMILIES],
      ['odd_emoji', ODD_EMOJI_PAIRS],
      ['wire_cut', WIRE_POOL],
      ['unscramble_word', UNSCRAMBLE_POOL],
      ['quick_typing', QUICK_TYPING_POOL],
      ['upside_down_read', UPSIDE_DOWN_POOL],
      ['missing_item', MISSING_ITEM_SETS],
      ['true_false', TRUE_FALSE_POOL],
      ['pair_match', PAIR_MATCH_POOL],
      ['no_tone', NO_TONE_POOL],
      ['imposter', IMPOSTER_POOL],
      ['letter_count', LETTER_COUNT_POOL],
      ['alarm_snooze', ALARM_SNOOZE_POOL],
      ['target_pass', TARGET_PASS_PROMPTS],
      ['hold_button', HOLD_BUTTON_POOL],
    ];
    for (const [name, pool] of pools) {
      expect(pool.length, `${name} pool size`).toBeGreaterThanOrEqual(15);
      expect(pool.length, `${name} pool size`).toBeLessThanOrEqual(25);
    }
  });
});

describe('Fisher-Yates Shuffle Bag (anti-repetition)', () => {
  it('serves every active type exactly once per cycle before refilling', () => {
    for (const mode of ['mixed', 'easy', 'wild'] as const) {
      const pool = challengePool(mode);
      const bag = new ShuffleBag(mode, mulberry32(1234 + pool.length));
      let previousLast: string | null = null;

      for (let cycle = 0; cycle < 3; cycle++) {
        const drawn: string[] = [];
        for (let i = 0; i < pool.length; i++) drawn.push(bag.next());
        expect(new Set(drawn).size).toBe(pool.length);
        expect([...drawn].sort()).toEqual([...pool].sort());
        if (previousLast !== null) expect(drawn[0]).not.toBe(previousLast);
        previousLast = drawn[drawn.length - 1];
      }
    }
  });

  it('resets cleanly when switching mode or starting a new game', () => {
    const bag = new ShuffleBag('mixed', mulberry32(77));
    for (let i = 0; i < 10; i++) bag.next();
    bag.setMode('easy');
    expect(bag.pool).toEqual(challengePool('easy'));
    expect(bag.drawnCount).toBe(0);
    const firstCycle = new Set<string>();
    for (let i = 0; i < challengePool('easy').length; i++) firstCycle.add(bag.next());
    expect(firstCycle.size).toBe(challengePool('easy').length);
    bag.reset();
    expect(bag.drawnCount).toBe(0);
    expect(challengePool('easy')).toContain(bag.next());
  });

  it('shuffles without mutating the source list', () => {
    const source = [1, 2, 3, 4, 5];
    const result = shuffleWithRng(mulberry32(9), source);
    expect(source).toEqual([1, 2, 3, 4, 5]);
    expect([...result].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('Challenge generators', () => {
  it('produces valid, self-consistent instances for all 35 types across many seeds', () => {
    const seenIds = new Set<string>();
    for (const type of CHALLENGE_IDS) {
      for (let seed = 1; seed <= 20; seed++) {
        const instance = generateChallenge(type, mulberry32(seed * 131 + type.length));
        expect(instance.type).toBe(type);
        expect(instance.data.type).toBe(type);
        expect(instance.difficulty).toBe(CHALLENGE_CATALOG[type].difficulty);
        expect(seenIds.has(instance.id)).toBe(false);
        seenIds.add(instance.id);
        const data = instance.data;

        switch (data.type) {
          case 'math': {
            const math = data as MathChallenge;
            const match = math.prompt.match(/(\d+) ([+\-×]) (\d+)/);
            expect(match).not.toBeNull();
            const a = Number(match![1]);
            const b = Number(match![3]);
            const expected = match![2] === '+' ? a + b : match![2] === '-' ? a - b : a * b;
            expect(math.choices[math.correctIndex]).toBe(String(expected));
            expect(math.choices).toHaveLength(4);
            expect(new Set(math.choices).size).toBe(4);
            break;
          }
          case 'stroop': {
            expect(data.choices).toHaveLength(4);
            expect(new Set(data.choices).size).toBe(4);
            const expected = data.ask === 'ink' ? data.inkKey : data.bgKey;
            expect(data.choices[data.correctIndex]).toBe(expected);
            expect(data.inkKey).not.toBe(data.bgKey);
            expect(COLOR_META[data.inkKey].label).not.toBe(data.word);
            break;
          }
          case 'reverse_instruction': {
            expect(data.buttons).toHaveLength(4);
            expect(data.buttons.some((button) => button.id === data.correctId)).toBe(true);
            expect(data.mainText.length).toBeGreaterThan(0);
            expect(data.finePrint.length).toBeGreaterThan(0);
            break;
          }
          case 'fake_math':
          case 'upside_down_read':
          case 'shadow_match':
          case 'pair_match':
          case 'no_tone_trap': {
            expect(data.choices).toHaveLength(4);
            expect(new Set(data.choices).size).toBe(4);
            expect(data.correctIndex).toBeGreaterThanOrEqual(0);
            expect(data.correctIndex).toBeLessThan(4);
            break;
          }
          case 'runaway_button': {
            expect(data.dodges).toBe(2);
            expect(data.label.length).toBeGreaterThan(0);
            break;
          }
          case 'emoji_count': {
            const emoji = data as EmojiCountChallenge;
            expect(emoji.grid).toHaveLength(20);
            expect(emoji.grid.filter((item) => item === emoji.target)).toHaveLength(emoji.count);
            expect(emoji.choices).toHaveLength(4);
            expect(new Set(emoji.choices).size).toBe(4);
            expect(emoji.choices[emoji.correctIndex]).toBe(emoji.count);
            break;
          }
          case 'odd_emoji': {
            expect(data.oddIndex).toBeGreaterThanOrEqual(0);
            expect(data.oddIndex).toBeLessThan(16);
            expect(data.base).not.toBe(data.odd);
            break;
          }
          case 'wire_cut': {
            expect(data.wires).toHaveLength(3);
            expect(data.wires.map((wire) => wire.color).sort()).toEqual(['blue', 'red', 'yellow']);
            expect(data.wires.some((wire) => wire.color === data.safeColor)).toBe(true);
            break;
          }
          case 'number_order': {
            expect(data.numbers).toHaveLength(5);
            expect(new Set(data.numbers).size).toBe(5);
            break;
          }
          case 'unscramble_word': {
            const word = data as UnscrambleWordChallenge;
            const answerLetters = word.answer
              .split('')
              .filter((ch) => ch !== ' ')
              .sort();
            const tileLetters = word.tiles.map((tile) => tile.ch).sort();
            expect(tileLetters).toEqual(answerLetters);
            expect(word.tiles.every((tile) => tile.ch !== ' ')).toBe(true);
            break;
          }
          case 'rapid_tap': {
            expect(data.targetTaps).toBe(5);
            break;
          }
          case 'panic_slider': {
            expect(data.zoneStart).toBeGreaterThanOrEqual(0);
            expect(data.zoneEnd).toBeLessThanOrEqual(100);
            expect(data.zoneEnd).toBeGreaterThan(data.zoneStart);
            expect(data.holdMs).toBe(400);
            break;
          }
          case 'hold_button': {
            expect(data.holdMs).toBeGreaterThan(0);
            break;
          }
          case 'scratch_reveal': {
            expect(data.rubsNeeded).toBe(4);
            expect(data.revealLabel.length).toBeGreaterThan(0);
            break;
          }
          case 'quick_typing': {
            const typing = data as QuickTypingChallenge;
            const words = typing.phrase.split(' ').sort();
            expect(typing.tiles.map((tile) => tile.word).sort()).toEqual(words);
            break;
          }
          case 'stop_the_bar': {
            expect(data.zoneStart).toBeGreaterThanOrEqual(0);
            expect(data.zoneEnd).toBeLessThanOrEqual(100);
            expect(data.speedPctPerSec).toBeGreaterThan(0);
            break;
          }
          case 'pump_balloon': {
            expect(data.safeMin).toBeLessThan(data.safeMax);
            expect(data.safeMax).toBeLessThanOrEqual(95);
            break;
          }
          case 'whack_a_bug': {
            expect(data.hitsNeeded).toBe(3);
            expect(data.spots).toBe(6);
            expect(data.bug.length).toBeGreaterThan(0);
            break;
          }
          case 'vault_dial': {
            expect(data.target % data.step).toBe(0);
            expect(data.start).not.toBe(data.target);
            expect(data.start).toBeGreaterThanOrEqual(data.min);
            expect(data.start).toBeLessThanOrEqual(data.max);
            expect(data.target).toBeGreaterThanOrEqual(data.min);
            expect(data.target).toBeLessThanOrEqual(data.max);
            break;
          }
          case 'steady_tilt': {
            expect(data.holdMs).toBe(1500);
            expect(data.tolerance).toBeGreaterThan(0);
            break;
          }
          case 'flash_memory': {
            expect(data.digits).toHaveLength(4);
            expect(data.digits.every((digit) => digit >= 0 && digit <= 9)).toBe(true);
            expect([...data.keypad].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
            break;
          }
          case 'missing_item': {
            const item = data as MissingItemChallenge;
            expect(item.shown).toHaveLength(4);
            expect(item.remaining).toHaveLength(3);
            expect(item.shown).toContain(item.missing);
            expect(item.remaining).not.toContain(item.missing);
            expect(item.choices).toHaveLength(4);
            expect(item.choices[item.correctIndex]).toBe(item.missing);
            break;
          }
          case 'quick_maze': {
            expect(data.path).toHaveLength(3);
            expect(new Set(data.path).size).toBe(3);
            for (let i = 0; i < data.path.length - 1; i++) {
              const a = data.path[i];
              const b = data.path[i + 1];
              const diff = Math.abs(a - b);
              const sameRow = Math.floor(a / 3) === Math.floor(b / 3);
              expect(diff === 3 || (diff === 1 && sameRow)).toBe(true);
            }
            expect(data.path.every((cell) => cell >= 0 && cell < 9)).toBe(true);
            break;
          }
          case 'rapid_true_false': {
            expect(data.statement.length).toBeGreaterThan(0);
            expect(typeof data.correct).toBe('boolean');
            break;
          }
          case 'category_imposter': {
            const imposter = data as CategoryImposterChallenge;
            expect(imposter.items).toHaveLength(4);
            expect(new Set(imposter.items).size).toBe(4);
            expect(imposter.oddIndex).toBeGreaterThanOrEqual(0);
            expect(imposter.oddIndex).toBeLessThan(4);
            break;
          }
          case 'letter_count': {
            const lc = data as LetterCountChallenge;
            const count = stripDiacritics(lc.phrase)
              .toUpperCase()
              .split('')
              .filter((ch) => ch === lc.letter).length;
            expect(lc.count).toBe(count);
            expect(lc.choices).toHaveLength(4);
            expect(lc.choices[lc.correctIndex]).toBe(count);
            break;
          }
          case 'forced_rps': {
            const moves = ['rock', 'paper', 'scissors'] as const;
            expect(moves).toContain(data.botMove);
            expect(moves).toContain(data.correctMove);
            expect(data.correctMove).not.toBe(data.botMove);
            if (data.rule === 'win') expect(RPS_META[data.correctMove].beats).toBe(data.botMove);
            else expect(RPS_META[data.botMove].beats).toBe(data.correctMove);
            break;
          }
          case 'alarm_snooze': {
            expect(data.buttons).toHaveLength(4);
            expect(new Set(data.buttons.map((button) => button.label)).size).toBe(4);
            const smallButtons = data.buttons.filter((button) => button.small);
            expect(smallButtons).toHaveLength(1);
            expect(smallButtons[0].label).toBe('Tắt hẳn');
            expect(smallButtons[0].id).toBe(data.targetId);
            break;
          }
          case 'charge_battery': {
            expect(data.startPct).toBe(1);
            expect(data.endPct).toBe(100);
            expect((data.endPct - data.startPct) % data.stepPct).toBe(0);
            break;
          }
          case 'target_pass': {
            expect(data.prompt.length).toBeGreaterThan(0);
            break;
          }
          case 'clean_mud': {
            expect(data.blobs).toHaveLength(3);
            expect(new Set(data.blobs.map((blob) => `${blob.x},${blob.y}`)).size).toBe(3);
            expect(data.blobs.every((blob) => blob.size > 0 && blob.x > 0 && blob.x < 100 && blob.y > 0 && blob.y < 100)).toBe(true);
            break;
          }
        }
      }
    }
  });

  it('is deterministic for a given RNG seed', () => {
    for (const type of CHALLENGE_IDS) {
      const a = generateChallenge(type, mulberry32(4242));
      const b = generateChallenge(type, mulberry32(4242));
      expect(a.data).toEqual(b.data);
    }
  });
});
