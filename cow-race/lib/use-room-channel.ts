'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';

import {
  ROOM_EVENTS,
  roomChannelName,
  type ParticipantRole,
  type PresenceParticipant,
} from './room-types';
import { extractParticipants } from './room-utils';
import { getSupabaseClient } from './supabase';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';
export type RoomEventName = (typeof ROOM_EVENTS)[keyof typeof ROOM_EVENTS];

export interface RoomChannelHandlers {
  onHostSync?: (payload: unknown) => void;
  onRaceStart?: (payload: unknown) => void;
  onRequestSync?: (payload: unknown) => void;
  onPresence?: (participants: PresenceParticipant[]) => void;
  /** Host-only: a participant joined or rejoined the channel. */
  onViewerJoined?: (participant: PresenceParticipant) => void;
}

interface UseRoomChannelOptions {
  roomId: string;
  clientId: string;
  role: ParticipantRole;
  enabled: boolean;
  handlers: RoomChannelHandlers;
}

export interface RoomChannelApi {
  status: ConnectionStatus;
  participants: PresenceParticipant[];
  viewerCount: number;
  send: (event: RoomEventName, payload: unknown) => Promise<boolean>;
}

/**
 * Supabase Realtime channel for a watch-party room using Broadcast + Presence.
 * - No database tables or custom WebSocket server required.
 * - Auto-resubscribes when the channel errors or times out.
 * - Host detects new Presence participants and answers sync requests.
 */
export function useRoomChannel({
  roomId,
  clientId,
  role,
  enabled,
  handlers,
}: UseRoomChannelOptions): RoomChannelApi {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [participants, setParticipants] = useState<PresenceParticipant[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const send = useCallback(async (event: RoomEventName, payload: unknown): Promise<boolean> => {
    const channel = channelRef.current;
    if (!channel) return false;
    try {
      await channel.send({ type: 'broadcast', event, payload });
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!enabled || !roomId || !clientId) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryCount = 0;
    let activeChannel: RealtimeChannel | null = null;
    const seenClients = new Set<string>();

    const cleanupChannel = (): void => {
      const channel = activeChannel;
      activeChannel = null;
      if (channelRef.current === channel) channelRef.current = null;
      if (channel) {
        try {
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors — a fresh channel will be created.
        }
      }
    };

    const scheduleReconnect = (): void => {
      if (disposed || retryTimer !== null) return;
      setStatus('reconnecting');
      const delay = Math.min(4500, 700 * 2 ** Math.min(retryCount, 3));
      retryCount += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        connect();
      }, delay);
    };

    const connect = (): void => {
      if (disposed) return;
      cleanupChannel();
      setStatus((current) => (current === 'connected' ? 'reconnecting' : current));

      const channel = supabase.channel(roomChannelName(roomId), {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: clientId },
        },
      });
      activeChannel = channel;
      channelRef.current = channel;

      channel.on('broadcast', { event: ROOM_EVENTS.hostSync }, (message) => {
        if (disposed || activeChannel !== channel) return;
        handlersRef.current.onHostSync?.(message.payload);
      });
      channel.on('broadcast', { event: ROOM_EVENTS.raceStart }, (message) => {
        if (disposed || activeChannel !== channel) return;
        handlersRef.current.onRaceStart?.(message.payload);
      });
      channel.on('broadcast', { event: ROOM_EVENTS.requestSync }, (message) => {
        if (disposed || activeChannel !== channel) return;
        handlersRef.current.onRequestSync?.(message.payload);
      });

      channel.on('presence', { event: 'sync' }, () => {
        if (disposed || activeChannel !== channel) return;
        const list = extractParticipants(channel.presenceState());
        setParticipants(list);
        handlersRef.current.onPresence?.(list);

        if (role === 'host') {
          for (const participant of list) {
            if (participant.clientId === clientId) continue;
            if (!seenClients.has(participant.clientId)) {
              seenClients.add(participant.clientId);
              handlersRef.current.onViewerJoined?.(participant);
            }
          }
          for (const id of [...seenClients]) {
            if (!list.some((participant) => participant.clientId === id)) seenClients.delete(id);
          }
        }
      });

      channel.subscribe((subscribeStatus) => {
        if (disposed || activeChannel !== channel) return;
        if (subscribeStatus === 'SUBSCRIBED') {
          retryCount = 0;
          setStatus('connected');
          void channel
            .track({ clientId, role, joinedAt: Date.now() })
            .catch(() => {
              // Tracking retries on the next presence sync / reconnect.
            });
          if (role === 'viewer') {
            void channel
              .send({ type: 'broadcast', event: ROOM_EVENTS.requestSync, payload: { from: clientId } })
              .catch(() => {
                // Host also sends state when it notices this viewer in Presence.
              });
          }
        } else if (
          subscribeStatus === 'CHANNEL_ERROR' ||
          subscribeStatus === 'TIMED_OUT' ||
          subscribeStatus === 'CLOSED'
        ) {
          scheduleReconnect();
        }
      });
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      cleanupChannel();
    };
  }, [roomId, clientId, role, enabled]);

  return {
    status: enabled ? status : 'reconnecting',
    participants,
    viewerCount: participants.length,
    send,
  };
}
