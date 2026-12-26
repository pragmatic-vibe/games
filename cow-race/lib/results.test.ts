import { describe, expect, it } from 'vitest';

import { buildResultCopyText } from './results';
import { buildShareUrl, decodeEntries, encodeEntries, parseShareSearch } from './share';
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
    expect(text).toContain(`Mã may mắn #${results.seed}`);
    expect(text).toContain('Bục vinh quang:');
    expect(text).toContain('🥇');
    expect(text).toContain('🥈');
    expect(text).toContain('🥉');
    expect(text).toContain('Rủ hội bạn mở link chia sẻ đua tiếp cho vui nhé!');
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

describe('Share link encoding/decoding', () => {
  it('round-trips Vietnamese names and numeric seed through query params', () => {
    const names = ['An', 'Bình', 'Chi', 'Dũng', 'Hương', 'Minh', 'Bò sữa đen trắng'];
    const encoded = encodeEntries(names);
    expect(decodeEntries(encoded)).toEqual(names);
    expect(encoded).not.toMatch(/[+/=]/);

    const url = buildShareUrl('https://example.com/dua-bo?old=1#hash', {
      entries: entriesFromNames(names),
      seed: 497247,
      durationSec: 35,
      mode: 'ranking',
    });
    const parsedUrl = new URL(url);
    expect(parsedUrl.origin).toBe('https://example.com');
    expect(parsedUrl.pathname).toBe('/dua-bo');
    expect(parsedUrl.searchParams.get('seed')).toBe('497247');
    expect(parsedUrl.searchParams.get('seed')).toMatch(/^\d+$/);
    expect(parsedUrl.searchParams.get('duration')).toBe('35');
    expect(parsedUrl.searchParams.get('mode')).toBe('ranking');
    expect(parsedUrl.hash).toBe('');

    const shared = parseShareSearch(parsedUrl.search);
    expect(shared).toEqual({
      names,
      seed: 497247,
      durationSec: 35,
      mode: 'ranking',
    });
  });

  it('returns null for missing, malformed or non-numeric share params', () => {
    expect(parseShareSearch('')).toBeNull();
    expect(parseShareSearch('?seed=123')).toBeNull();
    expect(parseShareSearch('?e=%%%invalid&seed=123')).toBeNull();
    expect(parseShareSearch(`?e=${encodeEntries(['An', 'Bình'])}&seed=abc`)).toBeNull();
    expect(decodeEntries('not-base64-json')).toBeNull();
  });

  it('falls back to safe defaults for missing duration/mode and negative seeds', () => {
    const query = `?e=${encodeEntries(['An', 'Bình'])}&seed=-4242`;
    expect(parseShareSearch(query)).toEqual({
      names: ['An', 'Bình'],
      seed: 4242,
      durationSec: 20,
      mode: 'winner',
    });
    const weird = `?e=${encodeEntries(['An', 'Bình'])}&seed=77&duration=999&mode=unknown`;
    expect(parseShareSearch(weird)).toMatchObject({ durationSec: 20, mode: 'winner', seed: 77 });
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
