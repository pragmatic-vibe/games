import { describe, expect, it } from 'vitest';

import { PUNISHMENTS, findPunishment, pickPunishment } from './punishments';

describe('Punishment cards', () => {
  it('ships 20+ unique, safe and non-empty funny cards', () => {
    expect(PUNISHMENTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(PUNISHMENTS.map((item) => item.id)).size).toBe(PUNISHMENTS.length);
    for (const item of PUNISHMENTS) {
      expect(item.text.trim().length).toBeGreaterThan(8);
      expect(item.emoji.trim().length).toBeGreaterThan(0);
    }
  });

  it('picks valid punishments and avoids the previous card when possible', () => {
    for (let i = 0; i < 60; i++) {
      const picked = pickPunishment(() => i / 60, 'water');
      expect(PUNISHMENTS).toContainEqual(picked);
      expect(picked.id).not.toBe('water');
    }
    // Deterministic boundaries
    expect(pickPunishment(() => 0).id).toBe(PUNISHMENTS[0].id);
    expect(pickPunishment(() => 0.9999).id).toBe(PUNISHMENTS[PUNISHMENTS.length - 1].id);
    // Unknown avoid id still returns a valid card
    expect(PUNISHMENTS).toContainEqual(pickPunishment(() => 0.5, 'does-not-exist'));
    expect(findPunishment(PUNISHMENTS[3].id)).toEqual(PUNISHMENTS[3]);
    expect(findPunishment('missing')).toBeNull();
  });
});
