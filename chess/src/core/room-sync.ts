'use client';

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

import type { Participant, SyncEvent } from './types';

export type SyncKind = 'supabase' | 'fallback';
export type SyncStatus = 'connecting' | 'connected' | 'reconnecting';

export interface RoomSync {
  readonly kind: SyncKind;
  connect(): void;
  disconnect(): void;
  send(event: SyncEvent, payload: unknown): Promise<boolean>;
  onMessage(handler: (event: SyncEvent, payload: unknown) => void): () => void;
  onPresence(handler: (participants: Participant[]) => void): () => void;
  onStatus(handler: (status: SyncStatus) => void): () => void;
  trackPresence(meta?: { name?: string }): void;
  getStatus(): SyncStatus;
  getParticipants(): Participant[];
}

export const SYNC_KIND_LABEL: Record<SyncKind, string> = {
  supabase: 'Supabase Realtime',
  fallback: 'Dự phòng cùng trình duyệt',
};

const CHANNEL_PREFIX = 'boardroom:';
const SYNC_EVENTS: SyncEvent[] = ['state', 'intent', 'reaction', 'hello', 'request_state'];
const PRESENCE_PREFIX = 'banco:presence:';
const MESSAGE_PREFIX = 'banco:msg:';
const PRESENCE_TTL_MS = 6000;
const PRESENCE_HEARTBEAT_MS = 1500;

export function channelNameForRoom(roomId: string): string {
  return `${CHANNEL_PREFIX}${roomId}`;
}

/* ------------------------------------------------------------------ */
/* Room codes                                                          */
/* ------------------------------------------------------------------ */

const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
// Long enough that room ids are not feasibly guessable. Joining still accepts
// older, shorter codes (see isValidRoomCode) so existing invite links keep working.
const CODE_LENGTH = 12;

export function generateRoomCode(): string {
  let out = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(CODE_LENGTH);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    return out;
  }
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
}

export function isValidRoomCode(code: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code) && code.length >= 3 && code.length <= 24;
}

/** Accepts a raw code, `?id=xxx` query or a full `/room?id=xxx` link. */
export function extractRoomCode(input: string): string {
  const raw = input.trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || raw.includes('/room')) {
    try {
      const url = new URL(raw, 'https://local.invalid');
      const fromQuery = url.searchParams.get('id');
      if (fromQuery) return normalizeRoomCode(fromQuery);
    } catch {
      // fall through to raw parsing
    }
  }
  const cleaned = raw.replace(/^\?/, '');
  if (cleaned.includes('id=')) {
    try {
      const id = new URLSearchParams(cleaned).get('id');
      if (id) return normalizeRoomCode(id);
    } catch {
      // ignore
    }
  }
  return normalizeRoomCode(raw);
}

/* ------------------------------------------------------------------ */
/* Presence helpers (pure, unit-tested)                                */
/* ------------------------------------------------------------------ */

export function sortParticipants(participants: Participant[]): Participant[] {
  return [...participants].sort((a, b) => a.joinedAt - b.joinedAt || a.clientId.localeCompare(b.clientId));
}

/**
 * Authority election: earliest connected participant wins (ties by clientId).
 * Every client derives the same value from Presence, enabling host migration
 * when the previous authority disconnects.
 */
export function pickHostId(participants: Participant[]): string | null {
  const sorted = sortParticipants(participants);
  return sorted[0]?.clientId ?? null;
}

export function extractParticipants(presenceState: unknown): Participant[] {
  if (typeof presenceState !== 'object' || presenceState === null) return [];
  const byClient = new Map<string, Participant>();
  for (const entries of Object.values(presenceState as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      if (typeof raw !== 'object' || raw === null) continue;
      const meta = raw as Record<string, unknown>;
      const clientId = typeof meta.clientId === 'string' ? meta.clientId : '';
      if (!clientId) continue;
      if (typeof meta.joinedAt !== 'number' || !Number.isFinite(meta.joinedAt)) continue;
      const joinedAt = meta.joinedAt;
      const existing = byClient.get(clientId);
      if (!existing || joinedAt < existing.joinedAt) {
        byClient.set(clientId, { clientId, joinedAt });
      }
    }
  }
  return sortParticipants([...byClient.values()]);
}

/* ------------------------------------------------------------------ */
/* Supabase client                                                     */
/* ------------------------------------------------------------------ */

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

let cachedClient: SupabaseClient | null = null;
let cachedClientKey = '';
let pendingClient: { key: string; promise: Promise<SupabaseClient | null> } | null = null;

async function loadSupabaseClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (!config) return null;
  const key = `${config.url}|${config.anonKey}`;
  if (cachedClient && cachedClientKey === key) return cachedClient;
  // React Strict Mode / reconnect can ask for a client twice before the dynamic
  // import resolves; share one promise so we never create two GoTrue clients.
  if (pendingClient && pendingClient.key === key) return pendingClient.promise;
  const promise = import('@supabase/supabase-js')
    .then(({ createClient }) => {
      const client = createClient(config.url, config.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        realtime: { params: { eventsPerSecond: 25 } },
      });
      cachedClient = client;
      cachedClientKey = key;
      return client;
    })
    .catch(() => null)
    .finally(() => {
      if (pendingClient?.key === key) pendingClient = null;
    });
  pendingClient = { key, promise };
  return promise;
}

/* ------------------------------------------------------------------ */
/* Supabase Realtime transport (Broadcast + Presence)                  */
/* ------------------------------------------------------------------ */

class SupabaseRoomSync implements RoomSync {
  readonly kind: SyncKind = 'supabase';
  private roomId: string;
  private clientId: string;
  private status: SyncStatus = 'connecting';
  private disposed = false;
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private meta: { name?: string } | null = null;
  private participants: Participant[] = [];
  private messageHandlers = new Set<(event: SyncEvent, payload: unknown) => void>();
  private presenceHandlers = new Set<(participants: Participant[]) => void>();
  private statusHandlers = new Set<(status: SyncStatus) => void>();

  constructor(roomId: string, clientId: string) {
    this.roomId = roomId;
    this.clientId = clientId;
  }

  connect(): void {
    this.disposed = false;
    if (this.client && this.channel) return;
    void this.openChannel();
  }

  private setStatus(status: SyncStatus): void {
    if (this.status === status) return;
    this.status = status;
    for (const handler of this.statusHandlers) handler(status);
  }

  private setParticipants(list: Participant[]): void {
    this.participants = list;
    for (const handler of this.presenceHandlers) handler(list);
  }

  private teardownChannel(): void {
    const client = this.client;
    const channel = this.channel;
    this.channel = null;
    if (client && channel) {
      try {
        void client.removeChannel(channel);
      } catch {
        // Ignore cleanup failure — a fresh channel will be created.
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.retryTimer !== null) return;
    this.setStatus('reconnecting');
    const delay = Math.min(4500, 700 * 2 ** Math.min(this.retryCount, 3));
    this.retryCount += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.teardownChannel();
      void this.openChannel();
    }, delay);
  }

  private async openChannel(): Promise<void> {
    if (this.disposed) return;
    const client = await loadSupabaseClient();
    if (!client || this.disposed) {
      this.setStatus('reconnecting');
      return;
    }
    this.client = client;
    this.setStatus(this.retryCount > 0 ? 'reconnecting' : 'connecting');

    const channel = client.channel(channelNameForRoom(this.roomId), {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: this.clientId },
      },
    });
    this.channel = channel;

    for (const event of SYNC_EVENTS) {
      channel.on('broadcast', { event }, (message) => {
        if (this.disposed || this.channel !== channel) return;
        for (const handler of this.messageHandlers) handler(event, message.payload);
      });
    }

    channel.on('presence', { event: 'sync' }, () => {
      if (this.disposed || this.channel !== channel) return;
      this.setParticipants(extractParticipants(channel.presenceState()));
    });

    channel.subscribe((subscribeStatus) => {
      if (this.disposed || this.channel !== channel) return;
      if (subscribeStatus === 'SUBSCRIBED') {
        this.retryCount = 0;
        this.setStatus('connected');
        void channel
          .track({ clientId: this.clientId, name: this.meta?.name ?? '', joinedAt: Date.now() })
          .catch(() => {});
      } else if (
        subscribeStatus === 'CHANNEL_ERROR' ||
        subscribeStatus === 'TIMED_OUT' ||
        subscribeStatus === 'CLOSED'
      ) {
        this.scheduleReconnect();
      }
    });
  }

  disconnect(): void {
    this.disposed = true;
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const client = this.client;
    const channel = this.channel;
    this.channel = null;
    this.client = null;
    if (client && channel) {
      try {
        void channel.untrack();
        void client.removeChannel(channel);
      } catch {
        // Ignore.
      }
    }
    this.participants = [];
  }

  async send(event: SyncEvent, payload: unknown): Promise<boolean> {
    const channel = this.channel;
    if (!channel) return false;
    try {
      await channel.send({ type: 'broadcast', event, payload });
      return true;
    } catch {
      return false;
    }
  }

  trackPresence(meta?: { name?: string }): void {
    this.meta = { name: meta?.name ?? '' };
    if (this.channel && this.status === 'connected') {
      void this.channel
        .track({ clientId: this.clientId, name: this.meta.name ?? '', joinedAt: Date.now() })
        .catch(() => {});
    }
  }

  onMessage(handler: (event: SyncEvent, payload: unknown) => void): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onPresence(handler: (participants: Participant[]) => void): () => void {
    this.presenceHandlers.add(handler);
    handler(this.participants);
    return () => this.presenceHandlers.delete(handler);
  }

  onStatus(handler: (status: SyncStatus) => void): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  getParticipants(): Participant[] {
    return this.participants;
  }
}

/* ------------------------------------------------------------------ */
/* Fallback transport: BroadcastChannel + localStorage presence        */
/* (works across tabs on the same browser when Supabase isn't set).    */
/* ------------------------------------------------------------------ */

interface StoredPresence extends Participant {
  name: string;
  ts: number;
}

class FallbackRoomSync implements RoomSync {
  readonly kind: SyncKind = 'fallback';
  private roomId: string;
  private clientId: string;
  private status: SyncStatus = 'connecting';
  private channel: BroadcastChannel | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private storageListener: ((event: StorageEvent) => void) | null = null;
  private meta: { name?: string } | null = null;
  private joinedAt: number | null = null;
  private participants: Participant[] = [];
  private presenceFingerprint = '';
  private messageHandlers = new Set<(event: SyncEvent, payload: unknown) => void>();
  private presenceHandlers = new Set<(participants: Participant[]) => void>();
  private statusHandlers = new Set<(status: SyncStatus) => void>();

  constructor(roomId: string, clientId: string) {
    this.roomId = roomId;
    this.clientId = clientId;
  }

  private presenceKey(clientId: string): string {
    return `${PRESENCE_PREFIX}${this.roomId}:${clientId}`;
  }

  private emitMessage(event: SyncEvent, payload: unknown): void {
    if (!(SYNC_EVENTS as string[]).includes(event)) return;
    for (const handler of this.messageHandlers) handler(event, payload);
  }

  connect(): void {
    if (this.channel || this.heartbeatTimer !== null) return;
    if (typeof window === 'undefined') return;

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(channelNameForRoom(this.roomId));
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { event?: unknown; payload?: unknown } | null;
        if (!data || typeof data.event !== 'string') return;
        this.emitMessage(data.event as SyncEvent, data.payload);
      };
      this.channel = channel;
    }

    this.storageListener = (event: StorageEvent) => {
      if (event.key === null) {
        this.refreshPresence();
        return;
      }
      if (event.key.startsWith(`${PRESENCE_PREFIX}${this.roomId}:`)) {
        this.refreshPresence();
        return;
      }
      if (!this.channel && event.key.startsWith(`${MESSAGE_PREFIX}${this.roomId}:`) && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as { event?: unknown; payload?: unknown };
          if (typeof parsed.event === 'string') this.emitMessage(parsed.event as SyncEvent, parsed.payload);
        } catch {
          // Ignore malformed cross-tab bus messages.
        }
      }
    };
    window.addEventListener('storage', this.storageListener);

    this.heartbeatTimer = setInterval(() => {
      this.writePresence();
      this.refreshPresence();
    }, PRESENCE_HEARTBEAT_MS);

    this.status = 'connected';
    for (const handler of this.statusHandlers) handler('connected');
    if (this.meta) this.writePresence();
    this.refreshPresence();
  }

  disconnect(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.storageListener && typeof window !== 'undefined') {
      window.removeEventListener('storage', this.storageListener);
    }
    this.storageListener = null;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(this.presenceKey(this.clientId));
      } catch {
        // Ignore.
      }
    }
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Ignore.
      }
      this.channel = null;
    }
    this.participants = [];
    this.status = 'connecting';
  }

  private writePresence(): void {
    if (typeof window === 'undefined') return;
    const joinedAt = this.joinedAt ?? Date.now();
    this.joinedAt = joinedAt;
    const entry: StoredPresence = {
      clientId: this.clientId,
      name: this.meta?.name ?? '',
      joinedAt,
      ts: Date.now(),
    };
    try {
      window.localStorage.setItem(this.presenceKey(this.clientId), JSON.stringify(entry));
    } catch {
      // Ignore storage failures.
    }
  }

  private refreshPresence(): void {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    const prefix = `${PRESENCE_PREFIX}${this.roomId}:`;
    const list: Participant[] = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw) as Partial<StoredPresence>;
          if (
            typeof parsed.clientId !== 'string' ||
            typeof parsed.joinedAt !== 'number' ||
            typeof parsed.ts !== 'number'
          ) {
            continue;
          }
          if (now - parsed.ts > PRESENCE_TTL_MS) {
            window.localStorage.removeItem(key);
            continue;
          }
          list.push({ clientId: parsed.clientId, joinedAt: parsed.joinedAt });
        } catch {
          // Ignore malformed entries.
        }
      }
    } catch {
      // Ignore storage access failures.
    }
    const sorted = sortParticipants(list);
    const fingerprint = sorted.map((p) => `${p.clientId}:${p.joinedAt}`).join('|');
    if (fingerprint === this.presenceFingerprint) return;
    this.presenceFingerprint = fingerprint;
    this.participants = sorted;
    for (const handler of this.presenceHandlers) handler(sorted);
  }

  async send(event: SyncEvent, payload: unknown): Promise<boolean> {
    if (this.channel) {
      try {
        this.channel.postMessage({ event, payload });
        return true;
      } catch {
        return false;
      }
    }
    // Mock bus for browsers without BroadcastChannel: cross-tab localStorage messages.
    if (typeof window === 'undefined') return false;
    try {
      const key = `${MESSAGE_PREFIX}${this.roomId}:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(key, JSON.stringify({ event, payload, ts: Date.now() }));
      return true;
    } catch {
      return false;
    }
  }

  trackPresence(meta?: { name?: string }): void {
    this.meta = { name: meta?.name ?? '' };
    if (this.status === 'connected') {
      this.writePresence();
      this.refreshPresence();
    }
  }

  onMessage(handler: (event: SyncEvent, payload: unknown) => void): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onPresence(handler: (participants: Participant[]) => void): () => void {
    this.presenceHandlers.add(handler);
    handler(this.participants);
    return () => this.presenceHandlers.delete(handler);
  }

  onStatus(handler: (status: SyncStatus) => void): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  getParticipants(): Participant[] {
    return this.participants;
  }
}

/* ------------------------------------------------------------------ */
/* Factory                                                             */
/* ------------------------------------------------------------------ */

export function createRoomSync(roomId: string, clientId: string): RoomSync {
  if (isSupabaseConfigured()) return new SupabaseRoomSync(roomId, clientId);
  return new FallbackRoomSync(roomId, clientId);
}
