'use client';

import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

export type RealtimeKind = 'supabase' | 'broadcast';
export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting';
export type RoomBroadcastEvent = 'state' | 'intent' | 'request_state';

export interface PresenceMeta {
  clientId: string;
  role: 'host' | 'guest';
  name: string;
  joinedAt: number;
}

export type MessageHandler = (event: RoomBroadcastEvent, payload: unknown) => void;

export interface RoomTransport {
  readonly kind: RealtimeKind;
  connect(): void;
  disconnect(): void;
  send(event: RoomBroadcastEvent, payload: unknown): Promise<boolean>;
  onMessage(handler: MessageHandler): () => void;
  onPresence(handler: (participants: PresenceMeta[]) => void): () => void;
  onStatus(handler: (status: RealtimeStatus) => void): () => void;
  trackPresence(meta: Omit<PresenceMeta, 'joinedAt' | 'clientId'>): void;
  getStatus(): RealtimeStatus;
  getPresence(): PresenceMeta[];
}

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

let supabaseSingleton: SupabaseClient | null = null;
let supabaseKey = '';

async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (!config) return null;
  const key = `${config.url}|${config.anonKey}`;
  if (supabaseSingleton && supabaseKey === key) return supabaseSingleton;
  try {
    const { createClient } = await import('@supabase/supabase-js');
    supabaseSingleton = createClient(config.url, config.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 30 } },
    });
    supabaseKey = key;
    return supabaseSingleton;
  } catch {
    return null;
  }
}

export function roomChannelName(roomId: string): string {
  return `hot-potato-room:${roomId}`;
}

const ROOM_EVENTS: RoomBroadcastEvent[] = ['state', 'intent', 'request_state'];

/* ------------------------------------------------------------------ */
/* Supabase Realtime Broadcast + Presence transport                    */
/* ------------------------------------------------------------------ */

class SupabaseTransport implements RoomTransport {
  readonly kind: RealtimeKind = 'supabase';
  private roomId: string;
  private clientId: string;
  private channel: RealtimeChannel | null = null;
  private client: SupabaseClient | null = null;
  private disposed = false;
  private status: RealtimeStatus = 'connecting';
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private messageHandlers = new Set<MessageHandler>();
  private presenceHandlers = new Set<(participants: PresenceMeta[]) => void>();
  private statusHandlers = new Set<(status: RealtimeStatus) => void>();
  private presence: PresenceMeta[] = [];
  private meta: Omit<PresenceMeta, 'joinedAt' | 'clientId'> | null = null;

  constructor(roomId: string, clientId: string) {
    this.roomId = roomId;
    this.clientId = clientId;
  }

  connect(): void {
    this.disposed = false;
    if (this.client && this.channel) return;
    void this.openChannel();
  }

  private setStatus(status: RealtimeStatus): void {
    if (this.status === status) return;
    this.status = status;
    for (const handler of this.statusHandlers) handler(status);
  }

  private setPresence(list: PresenceMeta[]): void {
    this.presence = list;
    for (const handler of this.presenceHandlers) handler(list);
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.retryTimer !== null) return;
    this.setStatus('reconnecting');
    const delay = Math.min(4500, 600 * 2 ** Math.min(this.retryCount, 3));
    this.retryCount += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.teardownChannel();
      void this.openChannel();
    }, delay);
  }

  private teardownChannel(): void {
    const client = this.client;
    const channel = this.channel;
    this.channel = null;
    if (client && channel) {
      try {
        void client.removeChannel(channel);
      } catch {
        // Ignore cleanup failures — a fresh channel will be created.
      }
    }
  }

  private async openChannel(): Promise<void> {
    if (this.disposed) return;
    const client = await getSupabaseClient();
    if (!client || this.disposed) {
      this.setStatus('reconnecting');
      return;
    }
    this.client = client;
    this.setStatus(this.retryCount > 0 ? 'reconnecting' : 'connecting');

    const channel = client.channel(roomChannelName(this.roomId), {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: this.clientId },
      },
    });
    this.channel = channel;

    for (const event of ROOM_EVENTS) {
      channel.on('broadcast', { event }, (message) => {
        if (this.disposed || this.channel !== channel) return;
        for (const handler of this.messageHandlers) handler(event, message.payload);
      });
    }

    channel.on('presence', { event: 'sync' }, () => {
      if (this.disposed || this.channel !== channel) return;
      this.setPresence(extractPresence(channel.presenceState()));
    });

    channel.subscribe((subscribeStatus) => {
      if (this.disposed || this.channel !== channel) return;
      if (subscribeStatus === 'SUBSCRIBED') {
        this.retryCount = 0;
        this.setStatus('connected');
        if (this.meta) {
          void channel
            .track({ ...this.meta, clientId: this.clientId, joinedAt: Date.now() })
            .catch(() => {});
        }
      } else if (
        subscribeStatus === 'CHANNEL_ERROR' ||
        subscribeStatus === 'TIMED_OUT' ||
        subscribeStatus === 'CLOSED'
      ) {
        this.scheduleReconnect();
      }
    });
  }

  async send(event: RoomBroadcastEvent, payload: unknown): Promise<boolean> {
    const channel = this.channel;
    if (!channel) return false;
    try {
      await channel.send({ type: 'broadcast', event, payload });
      return true;
    } catch {
      return false;
    }
  }

  trackPresence(meta: Omit<PresenceMeta, 'joinedAt' | 'clientId'>): void {
    this.meta = { ...meta };
    if (this.channel && this.status === 'connected') {
      void this.channel
        .track({ ...this.meta, clientId: this.clientId, joinedAt: Date.now() })
        .catch(() => {});
    }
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
    this.presence = [];
  }

  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onPresence(handler: (participants: PresenceMeta[]) => void): () => void {
    this.presenceHandlers.add(handler);
    handler(this.presence);
    return () => this.presenceHandlers.delete(handler);
  }

  onStatus(handler: (status: RealtimeStatus) => void): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  getStatus(): RealtimeStatus {
    return this.status;
  }

  getPresence(): PresenceMeta[] {
    return this.presence;
  }
}

/* ------------------------------------------------------------------ */
/* Same-browser fallback: BroadcastChannel + localStorage presence     */
/* ------------------------------------------------------------------ */

const FALLBACK_PRESENCE_PREFIX = 'hot-potato-presence:';
const PRESENCE_TTL_MS = 6500;
const PRESENCE_HEARTBEAT_MS = 1600;

interface StoredPresence extends PresenceMeta {
  ts: number;
}

class BroadcastTransport implements RoomTransport {
  readonly kind: RealtimeKind = 'broadcast';
  private roomId: string;
  private clientId: string;
  private channel: BroadcastChannel | null = null;
  private status: RealtimeStatus = 'connecting';
  private messageHandlers = new Set<MessageHandler>();
  private presenceHandlers = new Set<(participants: PresenceMeta[]) => void>();
  private statusHandlers = new Set<(status: RealtimeStatus) => void>();
  private presence: PresenceMeta[] = [];
  private meta: Omit<PresenceMeta, 'joinedAt' | 'clientId'> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private storageListener: ((event: StorageEvent) => void) | null = null;

  constructor(roomId: string, clientId: string) {
    this.roomId = roomId;
    this.clientId = clientId;
  }

  connect(): void {
    if (this.channel) return;
    if (typeof window === 'undefined') return;
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(roomChannelName(this.roomId));
      channel.onmessage = (event: MessageEvent) => {
        const data = event.data as { event?: unknown; payload?: unknown } | null;
        if (!data || typeof data.event !== 'string') return;
        if (!(ROOM_EVENTS as string[]).includes(data.event)) return;
        for (const handler of this.messageHandlers) handler(data.event as RoomBroadcastEvent, data.payload);
      };
      this.channel = channel;
    }
    if (typeof window !== 'undefined') {
      this.storageListener = (event: StorageEvent) => {
        if (event.key === null || event.key.startsWith(`${FALLBACK_PRESENCE_PREFIX}${this.roomId}:`)) {
          this.refreshPresence();
        }
      };
      window.addEventListener('storage', this.storageListener);
      window.addEventListener('beforeunload', this.handleUnload);
    }
    this.heartbeatTimer = setInterval(() => {
      this.writePresence();
      this.refreshPresence();
    }, PRESENCE_HEARTBEAT_MS);
    this.status = 'connected';
    for (const handler of this.statusHandlers) handler('connected');
    if (this.meta) this.writePresence();
    this.refreshPresence();
  }

  private handleUnload = (): void => {
    this.removePresenceEntry();
  };

  private presenceKey(clientId: string): string {
    return `${FALLBACK_PRESENCE_PREFIX}${this.roomId}:${clientId}`;
  }

  private writePresence(): void {
    if (!this.meta || typeof window === 'undefined') return;
    const entry: StoredPresence = {
      ...this.meta,
      clientId: this.clientId,
      joinedAt: Date.now(),
      ts: Date.now(),
    };
    try {
      window.localStorage.setItem(this.presenceKey(this.clientId), JSON.stringify(entry));
    } catch {
      // Ignore storage failures.
    }
  }

  private removePresenceEntry(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(this.presenceKey(this.clientId));
    } catch {
      // Ignore.
    }
  }

  private refreshPresence(): void {
    if (typeof window === 'undefined') return;
    const now = Date.now();
    const prefix = `${FALLBACK_PRESENCE_PREFIX}${this.roomId}:`;
    const list: PresenceMeta[] = [];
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
          list.push({
            clientId: parsed.clientId,
            role: parsed.role === 'host' ? 'host' : 'guest',
            name: typeof parsed.name === 'string' ? parsed.name : '',
            joinedAt: parsed.joinedAt,
          });
        } catch {
          // Ignore malformed entries.
        }
      }
    } catch {
      // Ignore storage access failures.
    }
    list.sort((a, b) => a.joinedAt - b.joinedAt);
    this.presence = list;
    for (const handler of this.presenceHandlers) handler(list);
  }

  async send(event: RoomBroadcastEvent, payload: unknown): Promise<boolean> {
    if (!this.channel) return false;
    try {
      this.channel.postMessage({ event, payload });
      return true;
    } catch {
      return false;
    }
  }

  trackPresence(meta: Omit<PresenceMeta, 'joinedAt' | 'clientId'>): void {
    this.meta = { ...meta };
    this.writePresence();
    this.refreshPresence();
  }

  disconnect(): void {
    this.removePresenceEntry();
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.storageListener && typeof window !== 'undefined') {
      window.removeEventListener('storage', this.storageListener);
      window.removeEventListener('beforeunload', this.handleUnload);
      this.storageListener = null;
    }
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Ignore.
      }
      this.channel = null;
    }
    this.presence = [];
  }

  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onPresence(handler: (participants: PresenceMeta[]) => void): () => void {
    this.presenceHandlers.add(handler);
    handler(this.presence);
    return () => this.presenceHandlers.delete(handler);
  }

  onStatus(handler: (status: RealtimeStatus) => void): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  getStatus(): RealtimeStatus {
    return this.status;
  }

  getPresence(): PresenceMeta[] {
    return this.presence;
  }
}

/* ------------------------------------------------------------------ */
/* Presence extraction & factory                                       */
/* ------------------------------------------------------------------ */

export function extractPresence(presenceState: unknown): PresenceMeta[] {
  const byClient = new Map<string, PresenceMeta>();
  if (typeof presenceState !== 'object' || presenceState === null) return [];
  for (const entries of Object.values(presenceState as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      if (typeof raw !== 'object' || raw === null) continue;
      const meta = raw as Record<string, unknown>;
      const clientId = typeof meta.clientId === 'string' ? meta.clientId : '';
      if (!clientId) continue;
      const role = meta.role === 'host' ? 'host' : 'guest';
      const name = typeof meta.name === 'string' ? meta.name : '';
      const joinedAt = typeof meta.joinedAt === 'number' && Number.isFinite(meta.joinedAt) ? meta.joinedAt : 0;
      const existing = byClient.get(clientId);
      if (!existing || role === 'host' || joinedAt < existing.joinedAt) {
        byClient.set(clientId, { clientId, role, name, joinedAt });
      }
    }
  }
  return [...byClient.values()].sort((a, b) => a.joinedAt - b.joinedAt);
}

export function createRoomTransport(roomId: string, clientId: string): RoomTransport {
  if (isSupabaseConfigured()) return new SupabaseTransport(roomId, clientId);
  return new BroadcastTransport(roomId, clientId);
}
