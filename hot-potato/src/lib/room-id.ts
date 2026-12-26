const ROOM_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const ROOM_ID_LENGTH = 4;
const ROOM_PREFIX = 'bom-';

/** Random short room id, e.g. `bom-84x2` (lowercase, avoids confusing characters). */
export function generateRoomId(): string {
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(ROOM_ID_LENGTH);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < ROOM_ID_LENGTH; i++) suffix += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  } else {
    for (let i = 0; i < ROOM_ID_LENGTH; i++) {
      suffix += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
  }
  return `${ROOM_PREFIX}${suffix}`;
}

export function normalizeRoomId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}
