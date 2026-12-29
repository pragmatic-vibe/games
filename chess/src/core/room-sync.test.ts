import { describe, expect, it } from 'vitest';

import {
  channelNameForRoom,
  extractParticipants,
  extractRoomCode,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  pickHostId,
  sortParticipants,
} from './room-sync';
import type { Participant } from './types';

describe('Room code helpers', () => {
  it('generates twelve-character lowercase codes without confusing characters', () => {
    const codes = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{12}$/);
      expect(isValidRoomCode(code)).toBe(true);
      codes.add(code);
    }
    expect(codes.size).toBeGreaterThan(70);
  });

  it('normalizes and validates room codes', () => {
    expect(normalizeRoomCode('  K7M2P  ')).toBe('k7m2p');
    expect(normalizeRoomCode('Ab-Cd!!')).toBe('ab-cd');
    expect(normalizeRoomCode('--abc--')).toBe('abc');
    expect(normalizeRoomCode('a'.repeat(60))).toHaveLength(24);
    expect(isValidRoomCode('abc')).toBe(true);
    expect(isValidRoomCode('ab')).toBe(false);
    expect(isValidRoomCode('a--b')).toBe(false);
    expect(isValidRoomCode('khong hop le')).toBe(false);
  });

  it('extracts room codes from raw input, query strings and invite URLs', () => {
    expect(extractRoomCode(' K7M2P ')).toBe('k7m2p');
    expect(extractRoomCode('?id=AbC123')).toBe('abc123');
    expect(extractRoomCode('id=AbC123&game=chess')).toBe('abc123');
    expect(extractRoomCode('https://banco.pages.dev/room?id=K7m2P&game=caro&turn=30')).toBe('k7m2p');
    expect(extractRoomCode('https://banco.pages.dev/room/?mode=online&id=zz99')).toBe('zz99');
    expect(extractRoomCode('   ')).toBe('');
    expect(extractRoomCode('!!!')).toBe('');
  });

  it('names Supabase channels per room', () => {
    expect(channelNameForRoom('k7m2p')).toBe('boardroom:k7m2p');
  });
});

describe('Presence helpers', () => {
  it('sorts participants by join time then clientId and picks the earliest as authority', () => {
    const list: Participant[] = [
      { clientId: 'zoe', joinedAt: 100 },
      { clientId: 'amy', joinedAt: 100 },
      { clientId: 'bob', joinedAt: 50 },
      { clientId: 'cat', joinedAt: 200 },
    ];
    expect(sortParticipants(list).map((p) => p.clientId)).toEqual(['bob', 'amy', 'zoe', 'cat']);
    expect(sortParticipants(list)).not.toBe(list);
    expect(pickHostId(list)).toBe('bob');
    expect(
      pickHostId([
        { clientId: 'zoe', joinedAt: 100 },
        { clientId: 'amy', joinedAt: 100 },
      ]),
    ).toBe('amy');
    expect(pickHostId([])).toBeNull();
  });

  it('extracts unique participants from Supabase presence state', () => {
    const presence = {
      'boardroom:k7m2p': [
        { clientId: 'host', joinedAt: 10, name: 'player' },
        { clientId: 'guest', joinedAt: 20 },
      ],
      anotherKey: [
        { clientId: 'guest', joinedAt: 99 }, // duplicate later entry ignored
        { clientId: 'host', joinedAt: 15 }, // duplicate later entry ignored
        { clientId: 'late', joinedAt: 30 },
        { clientId: '', joinedAt: 1 },
        { joinedAt: 5 },
        { clientId: 'bad', joinedAt: Number.NaN },
        null,
        'nope',
      ],
      broken: 'not-an-array',
    };
    const list = extractParticipants(presence);
    expect(list.map((p) => p.clientId)).toEqual(['host', 'guest', 'late']);
    expect(list.find((p) => p.clientId === 'host')?.joinedAt).toBe(10);
    expect(list.find((p) => p.clientId === 'guest')?.joinedAt).toBe(20);
    expect(extractParticipants(null)).toEqual([]);
    expect(extractParticipants('nope')).toEqual([]);
    expect(extractParticipants({})).toEqual([]);
  });
});
