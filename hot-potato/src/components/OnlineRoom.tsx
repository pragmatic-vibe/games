'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';

import { AppHeader } from '@/components/AppHeader';
import { Arena } from '@/components/Arena';
import { AvatarPicker } from '@/components/AvatarPicker';
import { LobbySettings } from '@/components/LobbySettings';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShuffleBag } from '@/lib/challenges';
import {
  continueAfterExplosion,
  createLobbyState,
  explodeBomb,
  isIntentEnvelope,
  isRoomState,
  isStateEnvelope,
  joinPlayer,
  makeIntentEnvelope,
  passBomb,
  resetToLobby,
  startNewGame,
  updateSettings,
} from '@/lib/game';
import {
  createRoomTransport,
  isSupabaseConfigured,
  type PresenceMeta,
  type RealtimeKind,
  type RealtimeStatus,
  type RoomBroadcastEvent,
  type RoomTransport,
} from '@/lib/realtime';
import { sfx } from '@/lib/sound';
import {
  clearRoomSnapshot,
  getOrCreateClientId,
  isHostRoom,
  loadRoomSnapshot,
  markHostRoom,
  saveRoomSnapshot,
} from '@/lib/storage';
import {
  AVATARS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type Intent,
  type RoomSettings,
  type RoomState,
} from '@/lib/types';
import { cleanPlayerName, cn, copyToClipboard } from '@/lib/utils';

interface OnlineRoomProps {
  roomId: string;
}

export function OnlineRoom({ roomId }: OnlineRoomProps) {
  const [hydrated, setHydrated] = useState(false);
  const [clientId, setClientId] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [status, setStatus] = useState<RealtimeStatus>('connecting');
  const [participants, setParticipants] = useState<PresenceMeta[]>([]);
  const [transportKind, setTransportKind] = useState<RealtimeKind>(() =>
    isSupabaseConfigured() ? 'supabase' : 'broadcast',
  );

  const [state, setState] = useState<RoomState | null>(null);

  // Join / host form
  const [nameInput, setNameInput] = useState('');
  const [joinAvatar, setJoinAvatar] = useState<string>(AVATARS[0]);
  const [joinName, setJoinName] = useState('');
  const [hasRequestedJoin, setHasRequestedJoin] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [joinBlocked, setJoinBlocked] = useState(false);

  const [inviteCopied, setInviteCopied] = useState(false);
  const [hostMissing, setHostMissing] = useState(false);

  // Refs (mirrors for async realtime callbacks)
  const isHostRef = useRef(false);
  const clientIdRef = useRef('');
  const stateRef = useRef<RoomState | null>(null);
  const transportRef = useRef<RoomTransport | null>(null);
  const knownHostIdRef = useRef<string | null>(null);
  const presenceKeyRef = useRef('');
  const lastTrackedPresenceRef = useRef('');
  const restoredRef = useRef(false);
  const bagRef = useRef<ShuffleBag | null>(null);
  const lastPunishmentRef = useRef<string | null>(null);
  const inviteTimerRef = useRef<number | null>(null);
  const handleMessageRef = useRef<(event: RoomBroadcastEvent, payload: unknown) => void>(() => {});

  if (!bagRef.current) bagRef.current = new ShuffleBag('mixed');
  isHostRef.current = isHost;
  clientIdRef.current = clientId;

  /* ------------------------------------------------------------------ */
  /* State commit helpers                                                */
  /* ------------------------------------------------------------------ */

  const commit = useCallback((next: RoomState | null) => {
    stateRef.current = next;
    setState(next);
    if (next && isHostRef.current) saveRoomSnapshot(next.roomId, next);
  }, []);

  /* ------------------------------------------------------------------ */
  /* Hydration & host snapshot restore                                   */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    const id = getOrCreateClientId();
    const host = isHostRoom(roomId);
    setClientId(id);
    setIsHost(host);
    clientIdRef.current = id;
    isHostRef.current = host;
    setTransportKind(isSupabaseConfigured() ? 'supabase' : 'broadcast');
    if (host) markHostRoom(roomId);
    setHydrated(true);
  }, [roomId]);

  useEffect(() => {
    if (!hydrated || !clientId || restoredRef.current) return;
    restoredRef.current = true;
    if (!isHost) return;
    const snapshot = loadRoomSnapshot(roomId);
    if (isRoomState(snapshot) && snapshot.roomId === roomId && snapshot.hostId === clientId) {
      const hostPlayer = snapshot.players.find((player) => player.id === clientId);
      if (hostPlayer) {
        setJoinName(hostPlayer.name);
        setJoinAvatar(hostPlayer.avatar);
        setNameInput(hostPlayer.name);
      }
      commit(snapshot);
    }
  }, [hydrated, clientId, isHost, roomId, commit]);

  /* ------------------------------------------------------------------ */
  /* Incoming realtime messages (host reducer + guest state sync)        */
  /* ------------------------------------------------------------------ */

  const handleMessage = useCallback(
    (event: RoomBroadcastEvent, payload: unknown) => {
      const transport = transportRef.current;

      if (event === 'state') {
        if (isHostRef.current) return;
        if (!isStateEnvelope(payload)) return;
        const incoming = payload.state;
        if (incoming.roomId !== roomId) return;
        const knownHost = knownHostIdRef.current;
        if (knownHost && incoming.hostId !== knownHost) return;
        knownHostIdRef.current = incoming.hostId;
        const current = stateRef.current;
        if (current && incoming.rev <= current.rev) return;
        stateRef.current = incoming;
        setState(incoming);
        return;
      }

      // Only the host processes intents / state requests.
      if (!isHostRef.current) return;
      const current = stateRef.current;
      if (!current) return;

      if (event === 'request_state') {
        void transport?.send('state', { state: current });
        return;
      }

      if (event === 'intent') {
        if (!isIntentEnvelope(payload)) return;
        const env = payload;
        const intent = env.intent;
        if (!env.from) return;

        if (intent.type === 'request_state') {
          void transport?.send('state', { state: current });
          return;
        }

        if (intent.type === 'join') {
          if (env.from === current.hostId) return;
          const result = joinPlayer(
            current,
            { id: env.from, name: intent.name, avatar: intent.avatar },
            Date.now(),
          );
          if (result.state !== current) {
            commit(result.state);
          } else if (result.joined) {
            void transport?.send('state', { state: current });
          }
          return;
        }

        if (intent.type === 'pass') {
          if (current.phase !== 'playing' || !current.game) return;
          if (env.from !== current.game.holderId) return;
          if (intent.holderId !== env.from) return;
          const next = passBomb(
            current,
            { holderId: env.from, challengeId: intent.challengeId, targetId: intent.targetId },
            bagRef.current!,
            Date.now(),
            Math.random,
          );
          if (next !== current) commit(next);
        }
      }
    },
    [commit, roomId],
  );
  handleMessageRef.current = handleMessage;

  /* ------------------------------------------------------------------ */
  /* Transport lifecycle                                                 */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (!hydrated || !clientId) return;
    const transport = createRoomTransport(roomId, clientId);
    transportRef.current = transport;
    setTransportKind(transport.kind);

    const unsubMessage = transport.onMessage((event, payload) => {
      handleMessageRef.current(event, payload);
    });

    const unsubPresence = transport.onPresence((list) => {
      const key = list.map((item) => `${item.clientId}:${item.role}:${item.name}:${item.joinedAt}`).join('|');
      if (key === presenceKeyRef.current) return;
      presenceKeyRef.current = key;
      setParticipants(list);
      // Host re-broadcasts when someone new shows up so late joiners catch up.
      if (isHostRef.current && stateRef.current) {
        void transport.send('state', { state: stateRef.current });
      }
    });

    const unsubStatus = transport.onStatus((next) => {
      setStatus(next);
      if (next === 'connected') {
        if (isHostRef.current && stateRef.current) {
          void transport.send('state', { state: stateRef.current });
        } else if (!isHostRef.current) {
          void transport.send('request_state', { from: clientId });
        }
      }
    });

    setStatus(transport.getStatus());
    transport.connect();

    return () => {
      unsubMessage();
      unsubPresence();
      unsubStatus();
      transport.disconnect();
      if (transportRef.current === transport) transportRef.current = null;
    };
  }, [hydrated, clientId, roomId]);

  /* ------------------------------------------------------------------ */
  /* Host: broadcast on every state change                               */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (!isHost || !state || status !== 'connected') return;
    void transportRef.current?.send('state', { state });
  }, [state, isHost, status]);

  /* ------------------------------------------------------------------ */
  /* Host: explosion timer                                               */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (!isHost || !state || state.phase !== 'playing' || !state.game) return;
    const game = state.game;
    const delay = Math.max(0, game.startedAt + game.fuseMs - Date.now());
    const timer = window.setTimeout(() => {
      const current = stateRef.current;
      if (!isHostRef.current || !current || current.phase !== 'playing' || !current.game) return;
      const next = explodeBomb(current, Date.now(), Math.random, lastPunishmentRef.current);
      if (next === current) return;
      if (next.explosion?.punishment) lastPunishmentRef.current = next.explosion.punishment.id;
      commit(next);
    }, delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, state?.phase, state?.game?.roundId, state?.game?.startedAt, state?.game?.fuseMs, commit]);

  /* ------------------------------------------------------------------ */
  /* Guest: retry join until host adds us                                */
  /* ------------------------------------------------------------------ */

  const isMember = Boolean(state && state.players.some((player) => player.id === clientId));

  useEffect(() => {
    if (isHost || !hydrated || !clientId || !hasRequestedJoin || isMember) return;
    if (!joinName) return;
    const sendJoin = () => {
      const transport = transportRef.current;
      if (!transport || transport.getStatus() !== 'connected') return;
      void transport.send(
        'intent',
        makeIntentEnvelope(clientId, { type: 'join', name: joinName, avatar: joinAvatar }),
      );
      void transport.send('request_state', { from: clientId });
    };
    sendJoin();
    const timer = window.setInterval(sendJoin, 1400);
    return () => window.clearInterval(timer);
  }, [isHost, hydrated, clientId, hasRequestedJoin, isMember, joinName, joinAvatar, status]);

  // Guest waiting helpers
  useEffect(() => {
    if (isHost || !hasRequestedJoin || isMember) {
      setWaitSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setWaitSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isHost, hasRequestedJoin, isMember]);

  useEffect(() => {
    if (isHost || !hasRequestedJoin || isMember || !state) {
      setJoinBlocked(false);
      return;
    }
    if (state.players.length < MAX_PLAYERS) {
      setJoinBlocked(false);
      return;
    }
    const timer = window.setTimeout(() => setJoinBlocked(true), 1600);
    return () => window.clearTimeout(timer);
  }, [isHost, hasRequestedJoin, isMember, state]);

  // Guest: ask for state on reconnect
  useEffect(() => {
    if (isHost || status !== 'connected' || !clientId) return;
    void transportRef.current?.send('request_state', { from: clientId });
  }, [isHost, status, clientId]);

  /* ------------------------------------------------------------------ */
  /* Presence                                                            */
  /* ------------------------------------------------------------------ */

  const myPlayer = state?.players.find((player) => player.id === clientId);
  const presenceName = myPlayer?.name ?? joinName;
  const hasState = state !== null;

  useEffect(() => {
    if (!hydrated || !clientId) return;
    if (isHost && !hasState) return;
    if (!presenceName) return;
    const transport = transportRef.current;
    if (!transport) return;
    // Only re-track when our role/name changes; the transport itself re-tracks
    // on reconnect, so this must never depend on room state or connection status.
    const key = `${isHost ? 'host' : 'guest'}|${presenceName}`;
    if (lastTrackedPresenceRef.current === key) return;
    lastTrackedPresenceRef.current = key;
    transport.trackPresence({ role: isHost ? 'host' : 'guest', name: presenceName });
  }, [hydrated, clientId, isHost, presenceName, hasState]);

  const hostOnline =
    isHost ||
    participants.length === 0 ||
    participants.some((participant) => participant.role === 'host');

  // Avoid flashing the "host left" banner during brief presence sync gaps.
  useEffect(() => {
    if (isHost || hostOnline || status !== 'connected') {
      setHostMissing(false);
      return;
    }
    const timer = window.setTimeout(() => setHostMissing(true), 3500);
    return () => window.clearTimeout(timer);
  }, [isHost, hostOnline, status]);

  useEffect(() => {
    return () => {
      if (inviteTimerRef.current !== null) window.clearTimeout(inviteTimerRef.current);
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Actions                                                             */
  /* ------------------------------------------------------------------ */

  const handleOpenRoom = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!clientId) return;
    const cleaned = cleanPlayerName(nameInput);
    if (!cleaned) {
      toast.error('Nhập tên của bạn trước khi mở phòng nhé!');
      return;
    }
    sfx.unlock();
    sfx.click();
    setJoinName(cleaned);
    setJoinAvatar(joinAvatar);
    markHostRoom(roomId);
    commit(createLobbyState(roomId, clientId, cleaned, joinAvatar, Date.now()));
    toast.success('Đã mở phòng! Copy link mời hội bạn vào chơi nhé 🎉');
  };

  const handleGuestJoin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = cleanPlayerName(nameInput);
    if (!cleaned) {
      toast.error('Nhập tên của bạn trước đã nhé!');
      return;
    }
    sfx.unlock();
    sfx.click();
    setJoinName(cleaned);
    setHasRequestedJoin(true);
    setJoinBlocked(false);
    setWaitSeconds(0);
  };

  const handleCancelJoin = () => {
    setHasRequestedJoin(false);
    setJoinBlocked(false);
    setWaitSeconds(0);
    setJoinName('');
  };

  const handleSettingsChange = useCallback(
    (partial: Partial<RoomSettings>) => {
      const current = stateRef.current;
      if (!current || !isHostRef.current) return;
      const next = updateSettings(current, clientIdRef.current, partial, Date.now());
      if (next !== current) commit(next);
    },
    [commit],
  );

  const handleStartGame = useCallback(() => {
    const current = stateRef.current;
    if (!current || !isHostRef.current || current.phase !== 'lobby') return;
    if (current.players.length < MIN_PLAYERS) {
      toast.error(`Cần ít nhất ${MIN_PLAYERS} người chơi — copy link mời thêm bạn bè nhé!`);
      return;
    }
    lastPunishmentRef.current = null;
    sfx.unlock();
    sfx.click();
    const next = startNewGame(current, current.hostId, bagRef.current!, Date.now(), Math.random);
    if (next !== current) commit(next);
  }, [commit]);

  const handlePass = useCallback(
    (extra?: { targetId?: string }) => {
      const current = stateRef.current;
      if (!current || current.phase !== 'playing' || !current.game) return;
      const from = clientIdRef.current;
      if (isHostRef.current) {
        if (current.game.holderId !== from) return;
        const next = passBomb(
          current,
          { holderId: from, challengeId: current.game.challenge.id, targetId: extra?.targetId },
          bagRef.current!,
          Date.now(),
          Math.random,
        );
        if (next !== current) commit(next);
      } else {
        const intent: Intent = {
          type: 'pass',
          holderId: from,
          challengeId: current.game.challenge.id,
          ...(extra?.targetId ? { targetId: extra.targetId } : {}),
        };
        void transportRef.current?.send('intent', makeIntentEnvelope(from, intent));
      }
    },
    [commit],
  );

  const handleContinue = useCallback(() => {
    const current = stateRef.current;
    if (!current || !isHostRef.current || current.phase !== 'exploded') return;
    const next = continueAfterExplosion(current, current.hostId, bagRef.current!, Date.now(), Math.random);
    if (next !== current) commit(next);
  }, [commit]);

  const handlePlayAgain = useCallback(() => {
    const current = stateRef.current;
    if (!current || !isHostRef.current || current.phase !== 'gameover') return;
    lastPunishmentRef.current = null;
    const next = startNewGame(current, current.hostId, bagRef.current!, Date.now(), Math.random);
    if (next !== current) commit(next);
  }, [commit]);

  const handleBackToLobby = useCallback(() => {
    const current = stateRef.current;
    if (!current || !isHostRef.current) return;
    const next = resetToLobby(current, current.hostId, Date.now());
    if (next !== current) commit(next);
  }, [commit]);

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return `/room/${roomId}`;
    return `${window.location.origin}/room/${roomId}`;
  }, [roomId]);

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(inviteUrl);
    if (ok) {
      setInviteCopied(true);
      toast.success('Đã sao chép link mời! Gửi cho hội bạn liền tay nhé 🔗');
      if (inviteTimerRef.current !== null) window.clearTimeout(inviteTimerRef.current);
      inviteTimerRef.current = window.setTimeout(() => {
        setInviteCopied(false);
        inviteTimerRef.current = null;
      }, 2200);
    } else {
      toast.error('Không sao chép tự động được — bạn copy link trên thanh địa chỉ nhé!');
    }
  };

  const handleResetRoom = () => {
    if (!isHostRef.current) return;
    clearRoomSnapshot(roomId);
    commit(null);
    setJoinName('');
    setNameInput('');
    toast.success('Đã xoá phòng cũ — bạn có thể mở phòng mới!');
  };

  /* ------------------------------------------------------------------ */
  /* Render helpers                                                      */
  /* ------------------------------------------------------------------ */

  const shell = (children: React.ReactNode, headerRight?: React.ReactNode) => (
    <div className="bg-party-grid relative min-h-screen overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 size-80 rounded-full bg-[#ff5722]/20 blur-3xl" />
        <div className="absolute top-40 -right-24 size-96 rounded-full bg-[#f472b6]/12 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-96 rounded-full bg-[#38bdf8]/10 blur-3xl" />
      </div>
      <main className="relative mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6">
        <AppHeader right={headerRight} />
        {children}
      </main>
    </div>
  );

  if (!hydrated || !clientId) {
    return shell(
      <div className="grid min-h-[55vh] place-items-center">
        <Card className="w-full max-w-sm border-white/10 bg-card/90 text-center">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-8">
            <Loader2 className="size-8 animate-spin text-[#ffb347]" />
            <p className="font-display text-xl font-extrabold text-foreground">Đang kết nối phòng #{roomId}...</p>
            <p className="text-xs font-semibold text-muted-foreground">Chuẩn bị sân khấu và quả bom nóng hổi!</p>
          </CardContent>
        </Card>
      </div>,
    );
  }

  /* ---------------- Host opens the room ---------------- */

  if (isHost && !state) {
    return shell(
      <>
        <div className="mx-auto max-w-lg">
          <div className="mb-5 text-center">
            <Badge variant="gold" className="mb-2 gap-1.5 px-3 py-1.5 text-[11px] tracking-normal normal-case">
              <Crown className="size-3.5" /> Bạn là chủ phòng · #{roomId}
            </Badge>
            <h1 className="font-arcade text-3xl leading-none font-extrabold text-[#fff6e6] text-glow-ember sm:text-4xl">
              MỞ PHÒNG THÔI!
            </h1>
            <p className="mt-2 text-sm font-semibold text-muted-foreground">
              Đặt tên và chọn avatar của bạn. Sau khi mở phòng, bạn sẽ nhận link mời để gửi cho hội bạn.
            </p>
          </div>

          <Card className="glow-card border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-xl">Thông tin chủ phòng</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleOpenRoom} className="space-y-4">
                <div className="flex items-end gap-3">
                  <AvatarPicker value={joinAvatar} onChange={setJoinAvatar} name={cleanPlayerName(nameInput) || 'chủ phòng'} />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Label htmlFor="host-name">Tên của bạn</Label>
                    <Input
                      id="host-name"
                      value={nameInput}
                      onChange={(event) => setNameInput(event.target.value)}
                      maxLength={MAX_NAME_LENGTH}
                      placeholder="VD: Sếp Tổng, Cô Giáo Thảo..."
                      autoComplete="off"
                      autoFocus
                    />
                  </div>
                </div>
                <Button type="submit" variant="accent" size="xl" className="min-h-14 w-full text-lg">
                  <Sparkles className="size-5" /> Mở phòng &amp; lấy link mời
                </Button>
                <p className="text-center text-[11px] font-semibold text-muted-foreground">
                  Chỉ chủ phòng mới có thể đổi luật chơi và bấm Bắt đầu.
                </p>
              </form>
            </CardContent>
          </Card>

          <div className="mt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Về trang chủ
            </Link>
          </div>
        </div>
      </>,
    );
  }

  /* ---------------- Guest joins the room ---------------- */

  if (!isMember) {
    if (!hasRequestedJoin) {
      return shell(
        <>
          <div className="mx-auto max-w-lg">
            <div className="mb-5 text-center">
              <Badge variant="sky" className="mb-2 gap-1.5 px-3 py-1.5 text-[11px] tracking-normal normal-case">
                <Users className="size-3.5" /> Phòng #{roomId}
              </Badge>
              <h1 className="font-arcade text-3xl leading-none font-extrabold text-[#fff6e6] text-glow-ember sm:text-4xl">
                VÀO PHÒNG NÀO!
              </h1>
              <p className="mt-2 text-sm font-semibold text-muted-foreground">
                Chọn nickname và avatar để cả phòng nhận ra bạn. Chủ phòng đang đợi để thả bom đó!
              </p>
            </div>

            <Card className="glow-card border-white/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-xl">Thông tin người chơi</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleGuestJoin} className="space-y-4">
                  <div className="flex items-end gap-3">
                    <AvatarPicker value={joinAvatar} onChange={setJoinAvatar} name={cleanPlayerName(nameInput) || 'bạn'} />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Label htmlFor="guest-name">Tên của bạn</Label>
                      <Input
                        id="guest-name"
                        value={nameInput}
                        onChange={(event) => setNameInput(event.target.value)}
                        maxLength={MAX_NAME_LENGTH}
                        placeholder="VD: Cô Giáo Thảo, Sếp Tổng..."
                        autoComplete="off"
                        autoFocus
                      />
                    </div>
                  </div>
                  <Button type="submit" variant="accent" size="xl" className="min-h-14 w-full text-lg">
                    🚪 Vào phòng
                  </Button>
                </form>
              </CardContent>
            </Card>

            {transportKind === 'broadcast' && (
              <div className="mt-4 rounded-2xl border border-[#ffd23f]/30 bg-[#ffd23f]/[0.07] px-4 py-3 text-xs leading-relaxed font-semibold text-[#ffe9b0]">
                Chưa cấu hình Supabase Realtime — phòng đang chạy ở chế độ cùng trình duyệt (mở link ở tab khác trên
                cùng máy). Thêm <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> và{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> vào <code className="font-mono">.env.local</code>{' '}
                để chơi online nhiều máy nhé!
              </div>
            )}

            <div className="mt-4 text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground transition hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" /> Về trang chủ
              </Link>
            </div>
          </div>
        </>,
      );
    }

    return shell(
      <div className="grid min-h-[55vh] place-items-center">
        <Card className="w-full max-w-md border-white/10 bg-card/90 text-center">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-8">
            {joinBlocked ? (
              <>
                <span className="text-4xl" aria-hidden="true">
                  😵
                </span>
                <p className="font-display text-2xl font-extrabold text-foreground">Phòng đã đủ {MAX_PLAYERS} người!</p>
                <p className="text-xs font-semibold text-muted-foreground">
                  Hội bạn đông quá rồi — chờ ván sau hoặc nhờ chủ phòng mở phòng mới nhé.
                </p>
                <Button type="button" variant="outline" size="lg" onClick={handleCancelJoin} className="mt-2 min-h-12">
                  <ArrowLeft className="size-4" /> Quay lại
                </Button>
              </>
            ) : (
              <>
                <div className="relative">
                  <div className="grid size-20 place-items-center rounded-full border-2 border-[#3f4a8a] bg-[#0d1230] text-4xl">
                    {joinAvatar}
                  </div>
                  <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border-2 border-[#141a3c] bg-[#ff7a1a]">
                    <Loader2 className="size-3.5 animate-spin text-[#250d02]" />
                  </span>
                </div>
                <p className="font-display text-2xl font-extrabold text-foreground">
                  Đang vào phòng #{roomId}...
                </p>
                <p className="text-sm font-semibold text-muted-foreground">
                  Xin chào <span className="font-extrabold text-[#ffb347]">{joinName}</span>! Đang chờ chủ phòng mở cửa
                  cho bạn.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Badge variant="secondary" className="normal-case tracking-normal">
                    {status === 'connected' ? 'Đã kết nối' : status === 'reconnecting' ? 'Đang kết nối lại...' : 'Đang kết nối...'}
                  </Badge>
                  {participants.length > 0 && (
                    <Badge variant="pink" className="normal-case tracking-normal">
                      👀 {participants.length} người đang xem
                    </Badge>
                  )}
                </div>
                {waitSeconds >= 5 && (
                  <p className="rounded-2xl border border-dashed border-[#ffd23f]/30 bg-[#ffd23f]/[0.06] px-4 py-2.5 text-[11.5px] leading-relaxed font-semibold text-[#ffe9b0]">
                    {state
                      ? 'Chủ phòng đã mở phòng nhưng chưa nhận được yêu cầu của bạn — thử lại sau vài giây nhé!'
                      : 'Chủ phòng chưa mở phòng. Hãy chắc chắn chủ phòng đã bấm “Tạo phòng Online” và đang mở đúng link này!'}
                  </p>
                )}
                <Button type="button" variant="outline" size="sm" onClick={handleCancelJoin} className="mt-1 min-h-10">
                  <ArrowLeft className="size-3.5" /> Đổi tên / quay lại
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>,
    );
  }

  /* ---------------- Member: lobby or arena ---------------- */

  const roomState = state!;
  const viewerCount = Math.max(participants.length, roomState.players.length, 1);
  const connectionLabel =
    status === 'connected' ? 'Đã kết nối' : status === 'reconnecting' ? 'Đang kết nối lại...' : 'Đang kết nối...';

  const headerRight = (
    <Badge variant={isHost ? 'gold' : 'sky'} className="hidden gap-1.5 px-3 py-1.5 text-[11px] tracking-normal normal-case sm:inline-flex">
      {isHost ? <Crown className="size-3.5" /> : <Users className="size-3.5" />}
      {isHost ? 'Chủ phòng' : 'Người chơi'}
    </Badge>
  );

  const roomBar = (
    <section className="mb-5 overflow-hidden rounded-3xl border border-white/10 bg-card/85 shadow-[0_18px_45px_-24px_rgba(0,0,0,0.9)]">
      <div className="flex flex-col gap-3 bg-gradient-to-r from-[#2a1b32] via-[#171b40] to-[#111a3d] px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isHost ? 'gold' : 'sky'} className="gap-1 px-2.5 py-1.5 text-[11px] tracking-normal">
            {isHost ? <Crown className="size-3.5" /> : <Users className="size-3.5" />}
            {isHost ? 'Chủ phòng' : 'Người chơi'}
          </Badge>
          <Badge variant="outline" className="gap-1 px-2.5 py-1.5 text-[11px] tracking-normal">
            <Sparkles className="size-3 text-[#ffd23f]" /> Phòng #{roomId}
          </Badge>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-[11px] font-extrabold text-foreground/85">
            <span
              className={cn(
                'size-2 rounded-full',
                status === 'connected' ? 'bg-emerald-400' : 'animate-pulse bg-amber-400',
              )}
              aria-hidden="true"
            />
            {status === 'connected' ? <Wifi className="size-3 text-emerald-300" /> : <WifiOff className="size-3 text-amber-300" />}
            {connectionLabel}
          </span>
          <Badge variant="pink" className="gap-1 px-3 py-1.5 text-[11px] tracking-normal normal-case">
            👀 {viewerCount} người đang xem
          </Badge>
          <Badge variant="muted" className="px-2.5 py-1.5 text-[10px] tracking-normal normal-case">
            {transportKind === 'supabase' ? 'Realtime: Supabase' : 'Realtime: cùng trình duyệt'}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="accent"
            size="lg"
            onClick={handleCopyInvite}
            className="min-h-12 rounded-2xl px-4 text-sm"
          >
            {inviteCopied ? <Check className="size-4" /> : <Link2 className="size-4" />}
            {inviteCopied ? 'Đã sao chép link mời!' : 'Copy link mời bạn'}
          </Button>
          {isHost && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetRoom}
              title="Xoá phòng hiện tại và mở phòng mới"
              className="min-h-11 text-[11px] text-muted-foreground hover:text-red-200"
            >
              Tạo phòng khác
            </Button>
          )}
        </div>
      </div>
    </section>
  );

  const hostOfflineBanner = !isHost && hostMissing && (
    <div className="mb-4 flex items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-4 py-2.5 text-center text-xs font-extrabold text-amber-200">
      <ShieldAlert className="size-4 shrink-0" /> Chủ phòng có vẻ đã rời phòng — chờ họ quay lại để tiếp tục nhé!
    </div>
  );

  /* Lobby */
  if (roomState.phase === 'lobby') {
    return shell(
      <>
        {roomBar}
        {hostOfflineBanner}
        <div className="mb-5">
          <p className="text-xs font-extrabold tracking-[0.22em] text-[#ff9a3d] uppercase">Phòng chờ</p>
          <h1 className="font-display mt-1 text-3xl leading-tight font-extrabold text-foreground sm:text-4xl">
            Cả nhà sẵn sàng chưa? 💣
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm font-semibold text-muted-foreground">
            Chia sẻ link mời cho hội bạn, thống nhất luật chơi rồi chủ phòng bấm <b className="text-[#ffb347]">Bắt đầu!</b>{' '}
            để thả quả bom đầu tiên.
          </p>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-4">
            {/* Invite link */}
            <Card className="glow-card border-white/10">
              <CardContent className="space-y-2 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#ffe9c7]">
                    <Link2 className="size-4 text-[#ffb347]" /> Link mời bạn bè
                  </p>
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Ai mở link cũng vào được phòng này
                  </span>
                </div>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={inviteUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    aria-label="Link mời phòng"
                    className="h-12 flex-1 font-mono text-xs font-semibold"
                  />
                  <Button type="button" variant="accent" size="lg" onClick={handleCopyInvite} className="min-h-12 shrink-0 px-4">
                    {inviteCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    <span className="hidden sm:inline">{inviteCopied ? 'Đã chép' : 'Sao chép'}</span>
                  </Button>
                </div>
                {transportKind === 'broadcast' && (
                  <p className="rounded-xl border border-[#ffd23f]/30 bg-[#ffd23f]/[0.07] px-3 py-2 text-[11px] leading-relaxed font-semibold text-[#ffe9b0]">
                    Chưa cấu hình Supabase Realtime — phòng chỉ hoạt động giữa các tab cùng trình duyệt. Thêm{' '}
                    <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> và{' '}
                    <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> vào <code className="font-mono">.env.local</code>{' '}
                    để chơi online nhiều máy!
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Players */}
            <Card className="glow-card border-white/10">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <span className="grid size-9 place-items-center rounded-xl border border-[#ff9a3d]/35 bg-[#ff7a1a]/12 text-[#ffb347]">
                      <Users className="size-4.5" />
                    </span>
                    Người chơi trong phòng
                  </CardTitle>
                  <Badge variant="secondary" className="px-2.5 py-1 tracking-normal normal-case">
                    {roomState.players.length}/{MAX_PLAYERS} người
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {roomState.players.map((player) => (
                    <div
                      key={player.id}
                      className={cn(
                        'flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 transition',
                        player.id === clientId
                          ? 'border-[#ff9a3d]/45 bg-[#ff7a1a]/10'
                          : 'border-white/10 bg-[#0d1230]/70',
                      )}
                    >
                      <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl border border-white/15 bg-[#0b102c] text-2xl">
                        {player.avatar}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-foreground">{player.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {player.isHost && (
                            <Badge variant="gold" className="gap-1 px-1.5 py-0.5 text-[9px]">
                              <Crown className="size-2.5" /> Chủ phòng
                            </Badge>
                          )}
                          {player.id === clientId && (
                            <Badge variant="ember" className="px-1.5 py-0.5 text-[9px]">
                              Bạn
                            </Badge>
                          )}
                          <Badge variant="mint" className="px-1.5 py-0.5 text-[9px]">
                            Sẵn sàng
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                  {roomState.players.length < MAX_PLAYERS && (
                    <div className="flex min-h-18 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 bg-white/[0.02] px-3 py-2.5 text-xs font-bold text-muted-foreground">
                      <Clock className="size-4 animate-pulse" /> Đang chờ thêm người qua link mời...
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Start / waiting */}
            {isHost ? (
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="accent"
                  size="xl"
                  onClick={handleStartGame}
                  disabled={roomState.players.length < MIN_PLAYERS}
                  className="min-h-15 w-full text-lg"
                >
                  💥 Bắt đầu!
                </Button>
                <p className="text-center text-xs font-semibold text-muted-foreground">
                  {roomState.players.length < MIN_PLAYERS
                    ? `Cần ít nhất ${MIN_PLAYERS} người chơi — copy link mời thêm bạn bè nhé!`
                    : 'Cả phòng đã sẵn sàng! Bấm Bắt đầu để thả bom thôi 🎉'}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-white/15 bg-white/[0.03] px-4 py-5 text-center">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#ffd23f]">
                  <Loader2 className="size-4 animate-spin" />
                  Đang chờ chủ phòng bấm Bắt đầu...
                </div>
                <p className="text-xs font-semibold text-muted-foreground">
                  Chủ phòng có thể chỉnh luật chơi và bắt đầu bất cứ lúc nào. Cứ chuẩn bị tinh thần ôm bom nhé 😈
                </p>
              </div>
            )}
          </div>

          <LobbySettings
            settings={roomState.settings}
            onChange={handleSettingsChange}
            disabled={!isHost}
          />
        </div>
      </>,
      headerRight,
    );
  }

  /* Playing / exploded / gameover */
  return shell(
    <>
      {roomBar}
      {hostOfflineBanner}
      <Arena
        state={roomState}
        clientId={clientId}
        isLocal={false}
        isHost={isHost}
        onPass={handlePass}
        onContinue={handleContinue}
        onPlayAgain={handlePlayAgain}
        onBackToLobby={handleBackToLobby}
      />
    </>,
    headerRight,
  );
}
