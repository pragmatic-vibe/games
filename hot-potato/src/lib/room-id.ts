const ROOM_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
// Long enough that room ids are not feasibly guessable; old short ids still
// normalize and join fine because normalizeRoomId has no minimum length.
const ROOM_ID_LENGTH = 12;
const ROOM_PREFIX = 'bom-';

/** Random room id, e.g. `bom-84x2kq7mnp3z` (lowercase, avoids confusing characters). */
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
