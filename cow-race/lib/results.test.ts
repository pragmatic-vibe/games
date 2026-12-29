import { describe, expect, it } from 'vitest';

import { buildResultCopyText } from './results';
import { entriesFromNames, entriesToText, parseNames, reconcileEntries, shuffleEntries } from './entries';
import { RaceEngine, SIM_STEP_SECONDS, type CowEntry, type RaceResults } from './race-engine';

function runRace(entries: CowEntry[], seed: number, mode: 'winner' | 'ranking', durationSec: 10 | 20 | 35 = 10): RaceResults {
  const engine = new RaceEngine({ entries, seed, durationSec, mode });
  while (engine.phase === 'racing') engine.step(SIM_STEP_SECONDS);
  if (!engine.results) throw new Error('Race did not finish');
  return engine.results;
}

const entries: CowEntry[] = entriesFromNames(['An', 'Bình', 'Chi', 'Dũng']);

describe('Shareable result text', () => {
  it('builds a clean Zalo/Messenger result message for winner mode', () => {
    const results = runRace(entries, 123456, 'winner', 10);
    const text = buildResultCopyText(results);
    expect(text).toContain('🐄💨 ĐUA BÒ ỤM BÒ — KẾT QUẢ 🏆');
    expect(text).toContain(`Quán quân: ${results.winner.name}`);
    expect(text).not.toContain('Mã may mắn');
    expect(text).toContain('Bục vinh quang:');
    expect(text).toContain('🥇');
    expect(text).toContain('🥈');
    expect(text).toContain('🥉');
    expect(text).toContain('Rủ hội bạn mở Đua Bò ỤM BÒ đua tiếp cho vui nhé!');
    // No leftover betting / prediction wording.
    expect(text).not.toMatch(/cược|kèo|dự đoán|đặt cược|xu ảo/i);
  });

  it('includes every standing when mode is full ranking', () => {
    const results = runRace(entries, 24680, 'ranking', 10);
    const text = buildResultCopyText(results);
    expect(text).toContain('Xếp hạng toàn bộ:');
    for (const entry of entries) expect(text).toContain(entry.name);
    expect(text).toContain(`Quán quân: ${results.winner.name}`);
    expect(text).not.toMatch(/cược|kèo|dự đoán|đặt cược|xu ảo/i);
  });
});

describe('Entry list helpers', () => {
  it('parses lines, collapses whitespace, drops blanks and caps at 80 cows', () => {
    expect(parseNames('  An  \n\n Bình   Nguyễn \n')).toEqual(['An', 'Bình Nguyễn']);
    const many = Array.from({ length: 95 }, (_, index) => `Bò ${index + 1}`).join('\n');
    expect(parseNames(many)).toHaveLength(80);
    expect(parseNames('   \n\n ')).toEqual([]);
  });

  it('keeps stable cow IDs for existing names and assigns fresh IDs to new lines', () => {
    const initial = entriesFromNames(['An', 'Bình', 'Chi']);
    const edited = reconcileEntries(initial, 'Chi\nAn\nBình\nDũng');
    expect(edited.map((entry) => entry.name)).toEqual(['Chi', 'An', 'Bình', 'Dũng']);
    expect(edited[0].id).toBe(initial[2].id);
    expect(edited[1].id).toBe(initial[0].id);
    expect(edited[2].id).toBe(initial[1].id);
    expect(edited[3].id).not.toBe(initial[0].id);
    // duplicate names get distinct IDs
    const duplicated = reconcileEntries(initial, 'An\nAn');
    expect(duplicated).toHaveLength(2);
    expect(duplicated[0].id).not.toBe(duplicated[1].id);
  });

  it('serializes entries back to text and shuffles without losing cows', () => {
    const list = entriesFromNames(['An', 'Bình', 'Chi', 'Dũng']);
    expect(entriesToText(list)).toBe('An\nBình\nChi\nDũng');
    const shuffled = shuffleEntries(list);
    expect(shuffled).toHaveLength(list.length);
    expect(new Set(shuffled.map((entry) => entry.id))).toEqual(new Set(list.map((entry) => entry.id)));
  });
});
