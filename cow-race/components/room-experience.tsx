'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Crown,
  Eye,
  Flag,
  Link2,
  PartyPopper,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { AppHeader } from '@/components/app-header';
import { Hint } from '@/components/hint';
import { RaceCanvas } from '@/components/race-canvas';
import { SetupPanel } from '@/components/setup-panel';
import { WinnerDialog } from '@/components/winner-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DEFAULT_ENTRIES,
  DEFAULT_NAMES,
  MIN_COWS,
  QUICK_PRESETS,
  entriesFromNames,
  entriesToText,
  reconcileEntries,
  shuffleEntries,
  type QuickPreset,
} from '@/lib/entries';
import { hashString } from '@/lib/race-engine';
import {
  COUNTDOWN_MS,
  ROOM_EVENTS,
  localStartAtFromHostSync,
  localStartAtFromRaceStart,
  type HostSyncPayload,
  type RoomPhase,
  type WatchPartyRacePayload,
} from '@/lib/room-types';
import {
  buildRoomInviteUrl,
  createRaceId,
  getHostSecret,
  getOrCreateClientId,
  isLikelyHostSync,
  isLikelyRacePayload,
} from '@/lib/room-utils';
import { sfx } from '@/lib/sound';
import { loadMuted, saveMuted } from '@/lib/storage';
import type { ActiveRace, CowEntry, RaceDuration, RaceMode, RaceResults, RaceStatus } from '@/lib/types';
import { useRoomChannel, type ConnectionStatus } from '@/lib/use-room-channel';
import { cn, copyToClipboard, randomSeed } from '@/lib/utils';

interface RoomData {
  cows: CowEntry[];
  durationSec: RaceDuration;
  mode: RaceMode;
  removeWinner: boolean;
  phase: RoomPhase;
  race: WatchPartyRacePayload | null;
  results: RaceResults | null;
}

function createInitialRoomData(): RoomData {
  return {
    cows: DEFAULT_ENTRIES.map((entry) => ({ ...entry })),
    durationSec: 20,
    mode: 'winner',
    removeWinner: false,
    phase: 'idle',
    race: null,
    results: null,
  };
}

const PHASE_META: Record<RoomPhase, { label: string; badge: 'sun' | 'orange' | 'pink' | 'green' }> = {
  idle: { label: 'Chờ chủ phòng', badge: 'sun' },
  countdown: { label: 'Chuẩn bị ỤM BÒ', badge: 'orange' },
  racing: { label: 'Đang đua', badge: 'pink' },
  finished: { label: 'Đã về đích', badge: 'green' },
};

function RoomLoading({ roomId }: { roomId: string }) {
  return (
    <div className="pasture-dots grid min-h-screen place-items-center px-4 py-10">
      <Card className="w-full max-w-md rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] text-center shadow-sticker">
        <CardContent className="flex flex-col items-center gap-3 px-6 py-8">
          <span className="inline-block size-9 animate-spin rounded-full border-4 border-[#f0e0c2] border-t-primary" />
          <p className="font-display text-xl font-extrabold text-brand-brown">Đang vào phòng #{roomId}...</p>
          <p className="text-xs font-semibold text-muted-foreground">
            Kết nối tới phòng xem chung và đồng bộ danh sách bò nào!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

interface RoomExperienceProps {
  roomId: string;
}

/**
 * Watch-party room powered by Supabase Realtime Broadcast + Presence.
 * - The host (secret stored in localStorage) owns room state and broadcasts
 *   HOST_SYNC / RACE_START.
 * - Viewers are read-only spectators who simulate the exact same deterministic
 *   race locally from the shared seed + synchronized startAt target.
 */
export function RoomExperience({ roomId }: RoomExperienceProps) {
  const [hydrated, setHydrated] = useState(false);
  const [roleResolved, setRoleResolved] = useState(false);
  const [clientId, setClientId] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [hostSecret, setHostSecret] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  /** Viewer has received at least one authoritative host snapshot. */
  const [synced, setSynced] = useState(false);

  const [room, setRoom] = useState<RoomData>(createInitialRoomData);
  const [rawText, setRawText] = useState(DEFAULT_NAMES.join('\n'));
  const [activeRace, setActiveRace] = useState<ActiveRace | null>(null);
  const [winnerOpen, setWinnerOpen] = useState(false);

  // Room-bar UI state
  const [inviteCopied, setInviteCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Refs (mirrors for async realtime callbacks)
  const isHostRef = useRef(false);
  const hostSecretRef = useRef<string | null>(null);
  const clientIdRef = useRef('');
  const roomRef = useRef(room);
  const activeRaceRef = useRef<ActiveRace | null>(activeRace);
  const statusRef = useRef<ConnectionStatus>('connecting');
  const sendRef = useRef<Awaited<ReturnType<typeof useRoomChannel>>['send'] | null>(null);

  const hostRevRef = useRef(0);
  const pendingSyncRef = useRef<number | null>(null);
  const knownHostIdRef = useRef<string | null>(null);
  const lastHostRevRef = useRef(0);
  const dismissedRaceRef = useRef<string | null>(null);
  const runIdRef = useRef(0);
  const processedRunRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const inviteTimerRef = useRef<number | null>(null);

  const commitRoom = (next: RoomData): void => {
    roomRef.current = next;
    setRoom(next);
  };

  const broadcastHostSyncNow = (): void => {
    if (!isHostRef.current) return;
    const secret = hostSecretRef.current;
    if (!secret) return;
    if (pendingSyncRef.current !== null) {
      window.clearTimeout(pendingSyncRef.current);
      pendingSyncRef.current = null;
    }
    const data = roomRef.current;
    hostRevRef.current = Math.max(hostRevRef.current + 1, Date.now());
    const payload: HostSyncPayload = {
      roomId,
      hostId: secret,
      rev: hostRevRef.current,
      hostNow: Date.now(),
      phase: data.phase,
      cows: data.cows,
      durationSec: data.durationSec,
      mode: data.mode,
      removeWinner: data.removeWinner,
      race: data.race,
      results: data.results,
    };
    void sendRef.current?.(ROOM_EVENTS.hostSync, payload);
  };

  const scheduleHostSync = (delay = 180): void => {
    if (!isHostRef.current) return;
    if (pendingSyncRef.current !== null) window.clearTimeout(pendingSyncRef.current);
    pendingSyncRef.current = window.setTimeout(() => {
      pendingSyncRef.current = null;
      broadcastHostSyncNow();
    }, delay);
  };

  /* ------------------------------------------------------------------ */
  /* Host: race lifecycle                                                */
  /* ------------------------------------------------------------------ */

  const startHostRace = (options: { cows?: CowEntry[]; fromFinished?: boolean } = {}): void => {
    if (!isHostRef.current) return;
    const secret = hostSecretRef.current;
    if (!secret) return;
    const data = roomRef.current;
    if (data.phase !== 'idle' && !(options.fromFinished && data.phase === 'finished')) return;
    if (statusRef.current !== 'connected') {
      toast.error('Đang kết nối lại phòng — chờ có kết nối ổn định rồi bắt đầu nhé!');
      return;
    }
    const cows = (options.cows ?? data.cows).map((cow) => ({ ...cow }));
    if (cows.length < MIN_COWS) {
      toast.error(`Cần ít nhất ${MIN_COWS} chú bò để bắt đầu cuộc đua nhé!`);
      return;
    }
    const hostNow = Date.now();
    const seed = randomSeed();
    const raceId = createRaceId(roomId, seed, hostNow);
    const payload: WatchPartyRacePayload = {
      raceId,
      roomId,
      hostId: secret,
      seed,
      cows,
      durationSec: data.durationSec,
      mode: data.mode,
      removeWinner: data.removeWinner,
      startAt: hostNow + COUNTDOWN_MS,
      sentAt: hostNow,
    };

    commitRoom({ ...data, cows, phase: 'countdown', race: payload, results: null });
    if (options.cows) setRawText(entriesToText(cows));

    sfx.unlock();
    setWinnerOpen(false);
    dismissedRaceRef.current = null;
    processedRunRef.current = null;
    const nextRunId = runIdRef.current + 1;
    runIdRef.current = nextRunId;
    const nextActive: ActiveRace = {
      runId: nextRunId,
      config: {
        entries: payload.cows,
        seed,
        durationSec: data.durationSec,
        mode: data.mode,
        startAt: payload.startAt,
        raceId,
      },
    };
    activeRaceRef.current = nextActive;
    setActiveRace(nextActive);

    void sendRef.current?.(ROOM_EVENTS.raceStart, payload);
    broadcastHostSyncNow();
  };

  const handleCanvasGo = (): void => {
    const data = roomRef.current;
    if (data.phase !== 'countdown') return;
    commitRoom({ ...data, phase: 'racing' });
    if (isHostRef.current) broadcastHostSyncNow();
  };

  const handleCanvasFinish = (raceResults: RaceResults): void => {
    const active = activeRaceRef.current;
    if (!active) return;
    if (processedRunRef.current === active.runId) return;
    processedRunRef.current = active.runId;
    const currentRaceId = active.config.raceId;
    const data = roomRef.current;

    if (isHostRef.current) {
      if (data.race && data.race.raceId !== currentRaceId) return;
      let nextCows = data.cows;
      if (data.removeWinner) {
        const remaining = data.cows.filter((cow) => cow.id !== raceResults.winner.cowId);
        if (remaining.length !== data.cows.length) {
          nextCows = remaining;
          setRawText(entriesToText(remaining));
        }
      }
      commitRoom({ ...data, cows: nextCows, phase: 'finished', results: raceResults });
      setWinnerOpen(true);
      sfx.victory();
      broadcastHostSyncNow();
    } else {
      // Viewer: keep the locally simulated results; ignore if host already reset.
      if (data.race && data.race.raceId !== currentRaceId) return;
      if (data.phase === 'idle') return;
      commitRoom({ ...data, phase: 'finished', results: raceResults });
      if (dismissedRaceRef.current !== currentRaceId) setWinnerOpen(true);
      sfx.victory();
    }
  };

  const handleHostResetRoom = (): void => {
    if (!isHostRef.current) return;
    const data = roomRef.current;
    const next: RoomData = {
      cows: data.cows,
      durationSec: data.durationSec,
      mode: data.mode,
      removeWinner: data.removeWinner,
      phase: 'idle',
      race: null,
      results: null,
    };
    commitRoom(next);
    activeRaceRef.current = null;
    setActiveRace(null);
    setWinnerOpen(false);
    dismissedRaceRef.current = null;
    processedRunRef.current = null;
    setRawText(entriesToText(next.cows));
    broadcastHostSyncNow();
    toast.success('Đã đặt lại phòng về trạng thái chờ bắt đầu!');
  };

  /* ------------------------------------------------------------------ */
  /* Host: setup controls                                                */
  /* ------------------------------------------------------------------ */

  const handleHostTextChange = (raw: string): void => {
    if (!isHostRef.current || roomRef.current.phase !== 'idle') return;
    const data = roomRef.current;
    const nextCows = reconcileEntries(data.cows, raw);
    setRawText(raw);
    commitRoom({ ...data, cows: nextCows });
    scheduleHostSync(180);
  };

  const handleHostApplyPreset = (preset: QuickPreset): void => {
    if (!isHostRef.current || roomRef.current.phase !== 'idle') return;
    const data = roomRef.current;
    const nextCows = entriesFromNames(preset.names);
    setRawText(entriesToText(nextCows));
    commitRoom({ ...data, cows: nextCows });
    broadcastHostSyncNow();
    toast.success(`Đã nạp mẫu “${preset.label}” — ${nextCows.length} chú bò vào chuồng! 🐄`);
  };

  const handleHostDurationChange = (value: RaceDuration): void => {
    if (!isHostRef.current || roomRef.current.phase !== 'idle') return;
    commitRoom({ ...roomRef.current, durationSec: value });
    broadcastHostSyncNow();
  };

  const handleHostModeChange = (value: RaceMode): void => {
    if (!isHostRef.current || roomRef.current.phase !== 'idle') return;
    commitRoom({ ...roomRef.current, mode: value });
    broadcastHostSyncNow();
  };

  const handleHostRemoveWinnerChange = (value: boolean): void => {
    if (!isHostRef.current || roomRef.current.phase !== 'idle') return;
    commitRoom({ ...roomRef.current, removeWinner: value });
    broadcastHostSyncNow();
  };

  const handleHostShuffle = (): void => {
    if (!isHostRef.current || roomRef.current.phase !== 'idle') return;
    const data = roomRef.current;
    if (data.cows.length < MIN_COWS) return;
    const shuffled = shuffleEntries(data.cows);
    setRawText(entriesToText(shuffled));
    commitRoom({ ...data, cows: shuffled });
    broadcastHostSyncNow();
    toast.success('Đã xào lại danh sách bò trong phòng! 🌀');
  };

  /* ------------------------------------------------------------------ */
  /* Realtime event handlers                                             */
  /* ------------------------------------------------------------------ */

  const handleRaceStartEvent = (rawPayload: unknown): void => {
    if (isHostRef.current) return;
    if (!isLikelyRacePayload(rawPayload)) return;
    const payload = rawPayload;
    if (payload.roomId !== roomId) return;
    const knownHost = knownHostIdRef.current;
    if (knownHost && payload.hostId !== knownHost) return;
    if (!knownHost) knownHostIdRef.current = payload.hostId;
    setSynced(true);

    // Ignore a duplicate delivery of the same race already running locally.
    if (
      activeRaceRef.current?.config.raceId === payload.raceId &&
      (roomRef.current.phase === 'countdown' || roomRef.current.phase === 'racing')
    ) {
      return;
    }

    const receivedAt = Date.now();
    const localStartAt = localStartAtFromRaceStart(payload, receivedAt);
    commitRoom({
      cows: payload.cows.map((cow) => ({ ...cow })),
      durationSec: payload.durationSec,
      mode: payload.mode,
      removeWinner: payload.removeWinner,
      phase: 'countdown',
      race: payload,
      results: null,
    });
    dismissedRaceRef.current = null;
    processedRunRef.current = null;
    setWinnerOpen(false);
    const nextRunId = runIdRef.current + 1;
    runIdRef.current = nextRunId;
    const nextActive: ActiveRace = {
      runId: nextRunId,
      config: {
        entries: payload.cows,
        seed: payload.seed,
        durationSec: payload.durationSec,
        mode: payload.mode,
        startAt: localStartAt,
        raceId: payload.raceId,
      },
    };
    activeRaceRef.current = nextActive;
    setActiveRace(nextActive);
  };

  const handleHostSyncEvent = (rawPayload: unknown): void => {
    if (isHostRef.current) return;
    if (!isLikelyHostSync(rawPayload)) return;
    const payload = rawPayload;
    if (payload.roomId !== roomId) return;
    const knownHost = knownHostIdRef.current;
    if (knownHost && payload.hostId !== knownHost) return;
    if (!knownHost) knownHostIdRef.current = payload.hostId;
    if (payload.rev <= lastHostRevRef.current) return;
    lastHostRevRef.current = payload.rev;
    setSynced(true);

    const receivedAt = Date.now();
    const race = payload.race && isLikelyRacePayload(payload.race) ? payload.race : null;
    const cows = payload.cows.map((cow) => ({ ...cow }));
    commitRoom({
      cows,
      durationSec: payload.durationSec,
      mode: payload.mode,
      removeWinner: payload.removeWinner,
      phase: payload.phase,
      race,
      results: payload.results ?? null,
    });

    const currentActive = activeRaceRef.current;
    const currentRaceId = currentActive?.config.raceId ?? null;

    if (payload.phase === 'idle' || !race) {
      activeRaceRef.current = null;
      setActiveRace(null);
      setWinnerOpen(false);
      dismissedRaceRef.current = null;
      processedRunRef.current = null;
      return;
    }

    const localStartAt = localStartAtFromHostSync(race, payload.hostNow, receivedAt);

    if (payload.phase === 'countdown' || payload.phase === 'racing') {
      if (currentRaceId !== race.raceId) {
        dismissedRaceRef.current = null;
        processedRunRef.current = null;
        const nextRunId = runIdRef.current + 1;
        runIdRef.current = nextRunId;
        const nextActive: ActiveRace = {
          runId: nextRunId,
          config: {
            entries: race.cows,
            seed: race.seed,
            durationSec: race.durationSec,
            mode: race.mode,
            startAt: localStartAt,
            raceId: race.raceId,
          },
        };
        activeRaceRef.current = nextActive;
        setActiveRace(nextActive);
        setWinnerOpen(false);
      }
    } else if (payload.phase === 'finished') {
      if (currentRaceId !== race.raceId) {
        // Late joiner after the race already finished: catch the canvas up to
        // the finish scene while the Winner dialog shows host results.
        const nextRunId = runIdRef.current + 1;
        runIdRef.current = nextRunId;
        const nextActive: ActiveRace = {
          runId: nextRunId,
          config: {
            entries: race.cows,
            seed: race.seed,
            durationSec: race.durationSec,
            mode: race.mode,
            startAt: localStartAt,
            raceId: race.raceId,
          },
        };
        activeRaceRef.current = nextActive;
        setActiveRace(nextActive);
      }
      if (dismissedRaceRef.current !== race.raceId) setWinnerOpen(true);
    }
  };

  const handleRequestSyncEvent = (): void => {
    if (!isHostRef.current) return;
    broadcastHostSyncNow();
  };

  const handleViewerJoined = (): void => {
    if (!isHostRef.current) return;
    broadcastHostSyncNow();
  };

  const { status, viewerCount, send } = useRoomChannel({
    roomId,
    clientId,
    role: isHost ? 'host' : 'viewer',
    enabled: hydrated && roleResolved && Boolean(clientId),
    handlers: {
      onHostSync: handleHostSyncEvent,
      onRaceStart: handleRaceStartEvent,
      onRequestSync: handleRequestSyncEvent,
      onViewerJoined: handleViewerJoined,
    },
  });

  isHostRef.current = isHost;
  hostSecretRef.current = hostSecret;
  clientIdRef.current = clientId;
  activeRaceRef.current = activeRace;
  statusRef.current = status;
  sendRef.current = send;

  /* ------------------------------------------------------------------ */
  /* Hydration, persistence & effects                                    */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    setClientId(getOrCreateClientId());
    const secret = getHostSecret(roomId);
    setIsHost(Boolean(secret));
    setHostSecret(secret);
    setSynced(Boolean(secret));
    setRoleResolved(true);
    const storedMuted = loadMuted();
    setMuted(storedMuted);
    sfx.setMuted(storedMuted);
    setHydrated(true);
  }, [roomId]);

  useEffect(() => {
    sfx.setMuted(muted);
    if (hydrated) saveMuted(muted);
  }, [muted, hydrated]);

  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Host announces the authoritative room state whenever (re)connected.
  useEffect(() => {
    if (!hydrated || !roleResolved || !clientId || !isHost) return;
    if (status !== 'connected') return;
    broadcastHostSyncNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, hydrated, roleResolved, clientId, isHost]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      if (inviteTimerRef.current !== null) window.clearTimeout(inviteTimerRef.current);
      if (pendingSyncRef.current !== null) window.clearTimeout(pendingSyncRef.current);
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Derived values                                                      */
  /* ------------------------------------------------------------------ */

  const activePresetId = useMemo(() => {
    const names = room.cows.map((entry) => entry.name);
    const preset = QUICK_PRESETS.find(
      (candidate) =>
        candidate.names.length === names.length && candidate.names.every((name, index) => name === names[index]),
    );
    return preset?.id ?? null;
  }, [room.cows]);

  const previewSeed = useMemo(() => (hashString(roomId) % 900000) + 100000, [roomId]);

  const phaseMeta = PHASE_META[room.phase];
  const peopleCount = Math.max(1, viewerCount);
  const connectionLabel =
    status === 'connected' ? 'Đã kết nối' : status === 'reconnecting' ? 'Đang kết nối lại...' : 'Đang kết nối...';

  const arenaSubtitle =
    room.phase === 'idle'
      ? isHost
        ? 'Bò đang khởi động ở vạch xuất phát — chỉnh danh sách, sẵn sàng rồi bấm ỤM BÒ nhé!'
        : 'Đang chờ chủ phòng bắt đầu cuộc đua...'
      : room.phase === 'countdown'
        ? 'Cùng đếm ngược 3… 2… 1… rồi xem bò nào phi nhanh nhất!'
        : room.phase === 'racing'
          ? 'Bò đang phi nước đại trên đồng cỏ — ai về nhất chờ về đích nha!'
          : 'ỤM BÒ đã cán đích! Xem quán quân ngay thôi.';

  const idleHint = isHost
    ? room.cows.length < MIN_COWS
      ? 'Thêm ít nhất 2 chú bò để mở đường đua nhé!'
      : 'Sẵn sàng rồi! Bấm Bắt đầu đua để cả phòng cùng ỤM BÒ nhé! 🐄💨'
    : 'Đang chờ chủ phòng bắt đầu cuộc đua...';

  const canHostReplay = room.cows.length >= MIN_COWS;
  const canHostRemove = room.results
    ? room.cows.filter((cow) => cow.id !== room.results?.winner.cowId).length >= MIN_COWS
    : false;
  const replayDisabledReason = isHost
    ? canHostReplay
      ? null
      : 'Chỉ còn dưới 2 chú bò trong danh sách — đóng bảng rồi thêm bò mới để đua tiếp nhé!'
    : 'Chỉ chủ phòng mới có thể bắt đầu ván tiếp — chờ chút nhé!';
  const removeDisabledReason = isHost
    ? canHostRemove
      ? null
      : 'Sau khi loại quán quân sẽ còn dưới 2 chú bò — không đủ để đua tiếp. Đóng bảng rồi thêm bò mới nhé!'
    : 'Chỉ chủ phòng mới có thể loại quán quân và bắt đầu ván tiếp!';

  const viewerBanner =
    room.phase === 'idle'
      ? {
          emoji: '⏳',
          title: 'Đang chờ chủ phòng bắt đầu cuộc đua...',
          subtitle:
            'Chủ phòng đang chỉnh danh sách bò và cấu hình. Khi họ bấm bắt đầu, cả phòng sẽ cùng đếm ngược 3… 2… 1… rồi ỤM BÒ!',
          tone: 'border-[#efcf8a] bg-[#fff7e2] text-[#7a4a09]',
        }
      : room.phase === 'countdown'
        ? {
            emoji: '🚦',
            title: 'Chủ phòng đã bắt đầu! Chuẩn bị ỤM BÒ...',
            subtitle: 'Cả phòng cùng đếm ngược 3… 2… 1… — chuẩn bị cổ vũ cho chú bò cưng nhé!',
            tone: 'border-[#f0c18a] bg-[#fff1dc] text-[#8a4a0d]',
          }
        : room.phase === 'racing'
          ? {
              emoji: '🏁',
              title: 'Cuộc đua đang diễn ra!',
              subtitle: 'Cùng cổ vũ chú bò cưng — kết quả sẽ hiện ngay khi bò về đích.',
              tone: 'border-[#f0b2bf] bg-[#fff0f3] text-[#9a3045]',
            }
          : {
              emoji: '🏆',
              title: 'Đã có kết quả!',
              subtitle: 'Chờ chủ phòng bắt đầu ván tiếp theo — trong lúc chờ bạn có thể xem lại kết quả.',
              tone: 'border-[#a8dbb1] bg-[#effbf0] text-[#1c6b34]',
            };

  /* ------------------------------------------------------------------ */
  /* UI handlers (copy invite, mute, reset confirm)                      */
  /* ------------------------------------------------------------------ */

  const handleCopyInvite = async (): Promise<void> => {
    const url = buildRoomInviteUrl(window.location.origin, roomId);
    const ok = await copyToClipboard(url);
    if (ok) {
      setInviteCopied(true);
      toast.success('Đã sao chép link mời! Gửi cho hội bạn liền nhé 🔗');
      if (inviteTimerRef.current !== null) window.clearTimeout(inviteTimerRef.current);
      inviteTimerRef.current = window.setTimeout(() => {
        setInviteCopied(false);
        inviteTimerRef.current = null;
      }, 2400);
    } else {
      toast.error('Không sao chép tự động được — bạn copy link trên thanh địa chỉ nhé!');
    }
  };

  const handleToggleMute = (): void => {
    const next = !muted;
    setMuted(next);
    sfx.setMuted(next);
    if (!next) {
      sfx.unlock();
      sfx.bellClink();
      toast.success('Đã bật âm thanh — sẵn sàng nghe bò rống lúc ỤM BÒ nhé! 🔔');
    } else {
      toast('Đã tắt âm thanh 🔇');
    }
  };

  const handleResetClick = (): void => {
    if (!isHostRef.current) return;
    if (!confirmReset) {
      setConfirmReset(true);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        setConfirmReset(false);
        resetTimerRef.current = null;
      }, 3000);
      return;
    }
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setConfirmReset(false);
    handleHostResetRoom();
  };

  const handleWinnerOpenChange = (open: boolean): void => {
    if (open) {
      setWinnerOpen(true);
      return;
    }
    setWinnerOpen(false);
    if (isHostRef.current) {
      if (roomRef.current.phase !== 'finished') return;
      const data = roomRef.current;
      const next: RoomData = { ...data, phase: 'idle', race: null, results: null };
      commitRoom(next);
      activeRaceRef.current = null;
      setActiveRace(null);
      dismissedRaceRef.current = null;
      processedRunRef.current = null;
      broadcastHostSyncNow();
    } else {
      dismissedRaceRef.current = roomRef.current.race?.raceId ?? activeRaceRef.current?.config.raceId ?? null;
    }
  };

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  if (!hydrated || !roleResolved || !clientId) {
    return <RoomLoading roomId={roomId} />;
  }

  return (
    <div className="pasture-dots relative min-h-screen overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 size-80 rounded-full bg-[#ffe27a]/35 blur-3xl" />
        <div className="absolute top-40 -right-28 size-96 rounded-full bg-[#b8f0c0]/45 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-96 rounded-full bg-[#ffd0dc]/30 blur-3xl" />
      </div>

      <main className="relative mx-auto w-full max-w-[1420px] px-4 pt-5 pb-14 sm:px-6 lg:px-8">
        <AppHeader
          muted={muted}
          onToggleMute={handleToggleMute}
          subtitle="Xem chung một cuộc đua — chỉ chủ phòng bấm bắt đầu, cả phòng cùng đếm ngược và ỤM BÒ!"
        />

        {/* Room bar */}
        <section className="mb-6 overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker">
          <div className="flex flex-col gap-3 bg-gradient-to-r from-[#fff2d3] via-[#fff9ec] to-[#eef8ff] px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={isHost ? 'orange' : 'sky'} className="gap-1 px-2.5 py-1.5 text-[11px] tracking-normal">
                {isHost ? <Crown className="size-3.5" /> : <Users className="size-3.5" />}
                {isHost ? 'Chủ phòng' : 'Người xem'}
              </Badge>
              <Badge variant="outline" className="px-2.5 py-1.5 text-[11px] tracking-normal">
                <Sparkles className="size-3 text-[#d97706]" /> Phòng #{roomId}
              </Badge>
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#ecd9b8] bg-white/80 px-3 py-1.5 text-[11px] font-extrabold text-brand-brown-soft">
                <span
                  className={cn(
                    'size-2.5 rounded-full',
                    status === 'connected' ? 'bg-[#2f9b50]' : 'animate-pulse bg-[#f59e0b]',
                  )}
                  aria-hidden="true"
                />
                {connectionLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="pink" className="gap-1 px-3 py-2 text-xs tracking-normal normal-case">
                <Eye className="size-3.5" /> 👀 {peopleCount} người đang xem
              </Badge>
              <Button
                type="button"
                variant="accent"
                size="lg"
                onClick={handleCopyInvite}
                className="h-11 rounded-2xl px-4 text-sm"
              >
                {inviteCopied ? <Check className="size-4" /> : <Link2 className="size-4" />}
                {inviteCopied ? 'Đã sao chép link mời!' : 'Copy link mời bạn bè'}
              </Button>
              {isHost && (
                <Hint
                  content="Đưa cả phòng về trạng thái chờ và dừng ván đang chạy (nếu có). Danh sách bò và luật chơi vẫn được giữ nguyên."
                  side="bottom"
                >
                  <Button
                    type="button"
                    variant={confirmReset ? 'destructive' : 'outline'}
                    size="lg"
                    onClick={handleResetClick}
                    className="h-11 rounded-2xl px-3.5 text-xs"
                  >
                    <RotateCcw className="size-4" />
                    {confirmReset ? 'Bấm lần nữa để đặt lại!' : 'Đặt lại phòng'}
                  </Button>
                </Hint>
              )}
            </div>
          </div>
        </section>

        <section className="grid items-start gap-5 lg:grid-cols-[minmax(350px,410px)_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)] xl:gap-6">
          {/* Left column: host controls OR viewer read-only room info */}
          <div className="min-w-0 space-y-5">
            {isHost ? (
              <SetupPanel
                rawText={rawText}
                entryCount={room.cows.length}
                durationSec={room.durationSec}
                mode={room.mode}
                removeWinner={room.removeWinner}
                locked={room.phase !== 'idle'}
                status={room.phase as RaceStatus}
                activePresetId={activePresetId}
                shareLabel="Copy link mời"
                onTextChange={handleHostTextChange}
                onApplyPreset={handleHostApplyPreset}
                onDurationChange={handleHostDurationChange}
                onModeChange={handleHostModeChange}
                onRemoveWinnerChange={handleHostRemoveWinnerChange}
                onShuffle={handleHostShuffle}
                onStart={() => startHostRace({})}
                onShare={() => {
                  void handleCopyInvite();
                }}
              />
            ) : (
              <Card className="overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker">
                <CardHeader className="border-b border-dashed border-[#ecd9b8] bg-gradient-to-r from-[#eef9ef] via-[#f9fdf6] to-[#fffdf8] pb-4">
                  <CardTitle className="flex items-center gap-2 text-2xl">
                    <span className="grid size-9 place-items-center rounded-xl bg-[#d8f2da] text-[#1e6b38] shadow-[0_3px_0_#a9d9ad]">
                      <PartyPopper className="size-5" />
                    </span>
                    Phòng xem chung
                  </CardTitle>
                  <p className="mt-1.5 text-[13px] font-semibold text-muted-foreground">
                    Bạn đang theo dõi với tư cách khách — mọi thay đổi từ chủ phòng sẽ tự đồng bộ về màn hình này!
                  </p>
                </CardHeader>

                <CardContent className="space-y-4 pt-5">
                  <div className={cn('flex items-start gap-3 rounded-2xl border-2 px-3.5 py-3.5', viewerBanner.tone)}>
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {viewerBanner.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-[17px] leading-snug font-extrabold">{viewerBanner.title}</p>
                      <p className="mt-1 text-[12px] leading-relaxed font-semibold text-muted-foreground">
                        {viewerBanner.subtitle}
                      </p>
                      {room.phase === 'finished' && room.results && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setWinnerOpen(true)}
                          className="mt-2 h-8 rounded-xl px-3 text-xs"
                        >
                          Xem lại kết quả
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!synced ? (
                      <Badge variant="muted" className="gap-1 normal-case tracking-normal">
                        <Clock className="size-3 animate-pulse" /> Đang đồng bộ phòng
                      </Badge>
                    ) : (
                      <Badge variant="green" className="gap-1 normal-case tracking-normal">
                        <Check className="size-3" /> Đã đồng bộ với chủ phòng
                      </Badge>
                    )}
                    <Badge variant="outline" className="normal-case tracking-normal">
                      🐄 {room.cows.length} chú bò
                    </Badge>
                    <Badge variant="outline" className="normal-case tracking-normal">
                      ⏱️ {room.durationSec} giây
                    </Badge>
                    <Badge variant="outline" className="normal-case tracking-normal">
                      {room.mode === 'winner' ? '🏆 Chọn 1 người thắng' : '📊 Xếp hạng toàn bộ'}
                    </Badge>
                  </div>

                  <div className="h-px bg-[#ecd9b8]" />

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-brand-brown">
                        <Flag className="size-4 text-[#1b6fa8]" /> Danh sách bò trong phòng
                      </h3>
                      <Badge variant="secondary" className="px-2 py-0.5 text-[10px] normal-case tracking-normal">
                        Chỉ xem
                      </Badge>
                    </div>
                    {room.cows.length === 0 ? (
                      <p className="rounded-xl border-2 border-dashed border-[#e6cfa5] bg-[#fffaf0] px-3 py-4 text-center text-xs font-bold text-muted-foreground">
                        Chủ phòng chưa thêm chú bò nào — chờ chút nhé!
                      </p>
                    ) : (
                      <ol className="pretty-scroll grid max-h-64 gap-1.5 overflow-y-auto pr-1">
                        {room.cows.map((cow, index) => (
                          <li
                            key={cow.id}
                            className="flex items-center gap-2.5 rounded-xl border border-[#f0e4cf] bg-white/85 px-2.5 py-1.5 text-xs text-brand-brown-soft"
                          >
                            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f4ead4] text-[11px] font-extrabold text-muted-foreground">
                              {index + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-extrabold text-brand-brown">{cow.name}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <p className="rounded-2xl border-2 border-dashed border-[#e6cfa5] bg-[#fffaf0] px-3.5 py-2.5 text-[11.5px] leading-relaxed font-semibold text-brand-brown-soft">
                    Chỉ chủ phòng mới có thể chỉnh danh sách, đổi cấu hình và bắt đầu cuộc đua. Bạn chỉ cần theo dõi và cổ
                    vũ — cả phòng sẽ chạy đúng cùng một kịch bản! 🐄
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right column: arena */}
          <div className="min-w-0 space-y-5">
            <Card className="overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker">
              <CardHeader className="border-b border-dashed border-[#ecd9b8] bg-gradient-to-r from-[#eaf7ff] via-[#f7fcff] to-[#fffdf8] pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="flex items-center gap-2 text-2xl">
                      <span className="grid size-9 place-items-center rounded-xl bg-[#cfefff] text-[#1b6fa8] shadow-[0_3px_0_#a6d5f2]">
                        <Flag className="size-5" />
                      </span>
                      Sân vận động ỤM BÒ
                    </CardTitle>
                    <p className="mt-1.5 max-w-2xl text-[13px] font-semibold text-muted-foreground">{arenaSubtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={phaseMeta.badge}
                      className={cn(
                        'gap-1 px-2.5 py-1.5 text-[10.5px] tracking-normal',
                        room.phase === 'racing' && 'animate-live-pulse',
                      )}
                    >
                      {room.phase === 'racing'
                        ? '🏁'
                        : room.phase === 'countdown'
                          ? '⏳'
                          : room.phase === 'finished'
                            ? '🏆'
                            : isHost
                              ? '🐄'
                              : '⏳'}
                      {room.phase === 'idle' && !isHost ? 'Chờ chủ phòng' : phaseMeta.label}
                    </Badge>
                    {room.race && (
                      <Hint
                        content="Mã may mắn dùng chung cho cả phòng — mọi người mô phỏng đúng cùng một kịch bản đua với seed này!"
                        side="bottom"
                      >
                        <Badge variant="outline" className="gap-1 px-2.5 py-1.5 text-[10.5px] tracking-normal tabular-nums">
                          <Sparkles className="size-3 text-[#d97706]" /> Mã may mắn #{room.race.seed}
                        </Badge>
                      </Hint>
                    )}
                    {!room.race && (
                      <Badge variant="outline" className="gap-1 px-2.5 py-1.5 text-[10.5px] tracking-normal">
                        <Link2 className="size-3 text-[#2f7fe0]" /> /room/{roomId}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-2.5 sm:p-3.5">
                <RaceCanvas
                  entries={room.cows}
                  seed={previewSeed}
                  activeRace={activeRace}
                  idleHint={idleHint}
                  onGo={handleCanvasGo}
                  onFinish={handleCanvasFinish}
                />
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 px-1 text-[11px] font-bold text-muted-foreground">
                  <span>
                    {room.mode === 'winner'
                      ? 'Chế độ: Chọn 1 người thắng — bò đầu tiên qua VỀ ĐÍCH là người thắng cuộc!'
                      : 'Chế độ: Xếp hạng toàn bộ — chờ cả đàn về đích rồi xếp hạng 1–2–3...'}
                  </span>
                  <span>
                    Thời lượng: {room.durationSec} giây · {room.cows.length} chú bò
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <footer className="mt-10 space-y-1 text-center text-[11.5px] font-semibold text-muted-foreground">
          <p>
            Phòng xem chung #{roomId} đồng bộ bằng Supabase Realtime — chỉ chủ phòng bắt đầu được cuộc đua, cả phòng xem đúng
            cùng một kịch bản. Chơi vui là chính 💚
          </p>
          <p>Chúc cả phòng ỤM BÒ thật vui! 🐄💨</p>
        </footer>
      </main>

      <WinnerDialog
        open={winnerOpen}
        onOpenChange={handleWinnerOpenChange}
        results={room.results}
        canReplay={isHost && canHostReplay}
        replayDisabledReason={replayDisabledReason}
        canRemoveAndContinue={isHost && canHostRemove}
        removeDisabledReason={removeDisabledReason}
        onReplay={() => startHostRace({ fromFinished: true })}
        onRemoveAndContinue={() => {
          if (!isHostRef.current) return;
          const winnerId = roomRef.current.results?.winner.cowId;
          if (!winnerId) return;
          const nextCows = roomRef.current.cows.filter((cow) => cow.id !== winnerId);
          if (nextCows.length < MIN_COWS) {
            toast.error(`Cần ít nhất ${MIN_COWS} chú bò để đua tiếp nhé!`);
            return;
          }
          startHostRace({ cows: nextCows, fromFinished: true });
        }}
        footerNote={
          isHost
            ? 'Đóng bảng này để về phòng chờ và chuẩn bị ván sau nhé!'
            : 'Đóng bảng này để xem lại đường đua — chờ chủ phòng bắt đầu ván tiếp nhé!'
        }
      />
    </div>
  );
}
