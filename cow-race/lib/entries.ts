import type { CowEntry } from './race-engine';
import { normalizeSpaces } from './utils';

export const MIN_COWS = 2;
export const MAX_COWS = 80;

let entryCounter = 0;

export function newEntryId(): string {
  entryCounter += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cow-${crypto.randomUUID()}`;
  }
  return `cow-${Date.now().toString(36)}-${entryCounter}`;
}

/** Each non-empty line is one cow; whitespace is collapsed and capped at MAX_COWS. */
export function parseNames(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => normalizeSpaces(line))
    .filter((line) => line.length > 0)
    .slice(0, MAX_COWS)
    .map((line) => Array.from(line).slice(0, 40).join(''));
}

/**
 * Rebuilds stable entry IDs from edited textarea content. Existing cows keep
 * their IDs when the list is reordered or minor edits happen; brand-new lines
 * get fresh IDs.
 */
export function reconcileEntries(previous: CowEntry[], rawText: string): CowEntry[] {
  const names = parseNames(rawText);
  const previousIdsByName = new Map<string, string[]>();
  for (const entry of previous) {
    const queue = previousIdsByName.get(entry.name) ?? [];
    queue.push(entry.id);
    previousIdsByName.set(entry.name, queue);
  }
  return names.map((name) => {
    const queue = previousIdsByName.get(name);
    const id = queue && queue.length > 0 ? queue.shift()! : newEntryId();
    return { id, name };
  });
}

export function entriesFromNames(names: string[]): CowEntry[] {
  return names.map((name) => ({ id: newEntryId(), name }));
}

export function entriesToText(entries: CowEntry[]): string {
  return entries.map((entry) => entry.name).join('\n');
}

export function shuffleEntries(entries: CowEntry[]): CowEntry[] {
  const shuffled = [...entries];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export const DEFAULT_NAMES = ['An', 'Bình', 'Chi', 'Dũng', 'Hương', 'Minh'];

/** Deterministic initial entries so SSR and client hydration render identically. */
export const DEFAULT_ENTRIES: CowEntry[] = DEFAULT_NAMES.map((name, index) => ({
  id: `default-cow-${index}`,
  name,
}));

export interface QuickPreset {
  id: string;
  label: string;
  hint: string;
  names: string[];
}

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'coffee',
    label: 'Ai trả tiền cà phê?',
    hint: 'Xem ai bao quán cà phê sáng mai nhé',
    names: ['An', 'Bình', 'Chi', 'Dũng', 'Hương', 'Minh'],
  },
  {
    id: 'lunch',
    label: 'Trưa nay ăn gì?',
    hint: 'Để bò quyết định bữa trưa của cả phòng',
    names: ['Cơm tấm', 'Phở bò', 'Bún chả', 'Bánh mì', 'Trà sữa', 'Mì cay'],
  },
  {
    id: 'weekend',
    label: 'Chốt lịch cuối tuần',
    hint: 'Cuối tuần này cả hội làm gì?',
    names: ['Đi biển', 'Ăn lẩu', 'Cà phê', 'Xem phim', 'Đá bóng', 'Ngủ nướng'],
  },
];

export const DURATION_OPTIONS: { value: 10 | 20 | 35; label: string; emoji: string; hint: string }[] = [
  { value: 10, label: 'Nhanh', emoji: '⚡', hint: '10 giây — nhanh gọn khỏi cãi' },
  { value: 20, label: 'Vừa', emoji: '🏇', hint: '20 giây — cân bằng, kịch tính vừa đủ' },
  { value: 35, label: 'Kịch tính', emoji: '🔥', hint: '35 giây — rượt đuổi nghẹt thở' },
];
