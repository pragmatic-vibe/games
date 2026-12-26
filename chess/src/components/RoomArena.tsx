'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { GameControls } from '@/components/GameControls';
import { QuickReactions } from '@/components/QuickReactions';
import { BrandMark, RoomHeader } from '@/components/RoomHeader';
import { SoundToggle } from '@/components/SoundToggle';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getGameMetadata } from '@/core/game-registry';
import { buildInviteUrl, buildRoomSearch, parseRoomConfig } from '@/core/types';
import { sfx } from '@/core/sound';
import { clockUrgency, formatClock } from '@/core/timer';
import { useRoom, type RoomApi } from '@/core/use-room';
import { normalizeRoomCode, isValidRoomCode, type SyncStatus } from '@/core/room-sync';
import { cn, copyToClipboard, hashString, randomToken } from '@/core/utils';
import { CaroBoard, CaroInfo } from '@/games/caro/CaroBoard';
import type { CaroMove, CaroState } from '@/games/caro/engine';
import { ChessBoard, ChessInfo } from '@/games/chess/ChessBoard';
import type { ChessMove, ChessState } from '@/games/chess/engine';
import type { GameMetadata, GameStatus, PlayerRole, PlayerSlot, RoomConfig, RoomMode } from '@/core/types';

const CLIENT_ID_KEY = 'banco:client:v1';

function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 8 && existing.length <= 80) return existing;
    const created = `client-${randomToken(12)}${Date.now().toString(36)}`;
    window.localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `client-${randomToken(16)}`;
  }
}

/* ------------------------------------------------------------------ */
/* Loading / invalid views                                             */
/* ------------------------------------------------------------------ */

export function RoomPageFallback() {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="size-7 animate-spin text-primary" />
        <p className="font-display text-xl font-semibold text-foreground">Đang chuẩn bị bàn cờ...</p>
      </div>
    </div>
  );
}

function InvalidRoomView({ title, description }: { title: string; description: string }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <Card className="w-full max-w-md border-[#e6dfd2] px-6 py-8 text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-brand-amber-soft text-[#8a5419]">
          <AlertCircle className="size-6" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className={cn(buttonVariants({ variant: 'default' }), 'h-11 rounded-xl px-5')}>
            <ArrowLeft className="size-4" /> Về trang chủ
          </Link>
          <Link href="/#play" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 rounded-xl px-5')}>
            Tạo phòng mới
          </Link>
        </div>
      </Card>
    </main>
  );
}

function ConnectingView({
  mode,
  roomId,
  syncStatus,
  syncKindLabel,
}: {
  mode: RoomMode;
  roomId: string;
  syncStatus: SyncStatus;
  syncKindLabel: string;
}) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md text-center">
        <div className="mb-5 flex items-center justify-center gap-2.5">
          <BrandMark />
          <span className="font-display text-2xl font-semibold text-foreground">Bàn Cờ</span>
        </div>
        <Card className="border-[#e6dfd2] px-6 py-8">
          <Loader2 className="mx-auto size-8 animate-spin text-primary" />
          <h1 className="font-display mt-3 text-xl font-semibold text-foreground">
            {mode === 'local' ? 'Đang mở bàn cờ...' : `Đang vào phòng #${roomId.toUpperCase()}...`}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {syncStatus === 'reconnecting'
              ? 'Đang kết nối lại với phòng...'
              : mode === 'local'
                ? 'Chuẩn bị quân cờ cho cả hai người chơi.'
                : `Đang đồng bộ qua ${syncKindLabel}. Chờ chủ phòng gửi trạng thái ván đấu...`}
          </p>
          <div className="mt-4 flex justify-center">
            <Badge variant="outline" className="gap-1.5 tracking-normal normal-case">
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  syncStatus === 'connected' ? 'bg-[#2f8f63]' : 'animate-pulse bg-[#c9853f]',
                )}
              />
              {syncStatus === 'connected'
                ? 'Đã kết nối'
                : syncStatus === 'reconnecting'
                  ? 'Đang kết nối lại...'
                  : 'Đang kết nối...'}
            </Badge>
          </div>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> Về trang chủ
            </Link>
          </div>
        </Card>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Floating reactions                                                  */
/* ------------------------------------------------------------------ */

function FloatingReactions({ reactions }: { reactions: RoomApi['reactions'] }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[26px]"
      aria-hidden="true"
    >
      {reactions.map((reaction) => {
        const seed = hashString(reaction.id);
        const left = 14 + (seed % 72);
        const drift = ((seed >> 4) % 2 === 0 ? -1 : 1) * (20 + (seed % 30));
        return (
          <div
            key={reaction.id}
            className="animate-reaction absolute bottom-[16%] flex flex-col items-center gap-0.5"
            style={{ left: `${left}%`, ['--drift' as string]: `${drift}px` }}
          >
            <span className="text-4xl drop-shadow-[0_4px_6px_rgba(40,30,15,0.25)]">{reaction.emoji}</span>
            <span className="rounded-full border border-[#e4dccf] bg-white/95 px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap text-foreground shadow-[0_4px_12px_rgba(60,45,20,0.15)]">
              {reaction.text}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status card                                                         */
/* ------------------------------------------------------------------ */

function seatText(metadata: GameMetadata, slot: PlayerSlot): string {
  return `${metadata.seats[slot].symbol} ${metadata.seats[slot].label}`;
}

function statusCopy(
  metadata: GameMetadata,
  status: GameStatus,
  turn: PlayerSlot,
  myRole: PlayerRole,
  isLocal: boolean,
): { title: string; detail: string; tone: 'turn' | 'win' | 'lose' | 'draw' } {
  if (status.over) {
    const detail = status.reason || 'Ván đấu đã kết thúc.';
    if (status.winner === 'draw' || status.winner === null) {
      return { title: 'Ván cờ hòa', detail, tone: 'draw' };
    }
    if (isLocal) {
      return { title: `${seatText(metadata, status.winner)} thắng!`, detail, tone: 'win' };
    }
    if (myRole === status.winner) {
      return { title: 'Bạn thắng! 🎉', detail, tone: 'win' };
    }
    if (myRole === 'p1' || myRole === 'p2') {
      return { title: 'Bạn thua', detail, tone: 'lose' };
    }
    return { title: `${seatText(metadata, status.winner)} thắng!`, detail, tone: 'win' };
  }

  const nextSeat = seatText(metadata, turn);
  if (isLocal) {
    return {
      title: `Lượt ${nextSeat}`,
      detail:
        metadata.id === 'caro'
          ? 'Chạm vào ô trống để đặt quân cho bên đang tới lượt.'
          : 'Chạm quân để chọn rồi chạm ô đích để đi.',
      tone: 'turn',
    };
  }
  if (myRole === turn) {
    return {
      title: 'Lượt của bạn',
      detail:
        metadata.id === 'caro'
          ? `Bạn cầm ${nextSeat} — chạm ô trống để đặt quân.`
          : `Bạn cầm ${nextSeat} — chạm quân rồi chạm ô đích để đi.`,
      tone: 'turn',
    };
  }
  if (myRole === 'p1' || myRole === 'p2') {
    return { title: 'Đến lượt đối thủ', detail: `Đang chờ ${nextSeat} suy nghĩ nước đi...`, tone: 'turn' };
  }
  return { title: `${nextSeat} đang suy nghĩ...`, detail: 'Bạn đang theo dõi ván đấu với tư cách khán giả.', tone: 'draw' };
}

function StatusCard({ room, metadata }: { room: RoomApi; metadata: GameMetadata }) {
  const copy = statusCopy(metadata, room.status, room.turn, room.myRole, room.isLocal);
  const checked =
    room.config.gameId === 'chess' &&
    !room.status.over &&
    Boolean((room.state as { inCheck?: boolean } | null)?.inCheck);

  const urgency = room.clock.running
    ? clockUrgency(room.clock.remainingMs, room.turnClock.durationMs)
    : 'calm';
  const showClock = !room.status.over && room.clock.running;

  return (
    <Card className="shrink-0 overflow-hidden border-[#e6dfd2]">
      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="gap-1 px-2 py-0.5 text-[10px] tracking-normal normal-case">
              {metadata.id === 'chess' ? '♞' : '●'} {metadata.name}
            </Badge>
            {checked && (
              <Badge variant="clay" className="px-2 py-0.5 text-[10px] tracking-normal normal-case">
                Chiếu tướng!
              </Badge>
            )}
            {room.isLocal && (
              <Badge variant="muted" className="px-2 py-0.5 text-[10px] tracking-normal normal-case">
                Chung máy
              </Badge>
            )}
          </div>

          <h2
            className={cn(
              'font-display mt-1.5 text-[1.55rem] leading-[1.12] font-semibold',
              copy.tone === 'win' && 'text-[#80501b]',
              copy.tone === 'lose' && 'text-destructive',
              copy.tone === 'draw' && 'text-foreground',
              copy.tone === 'turn' && 'text-foreground',
            )}
          >
            {copy.title}
          </h2>
          <p className="mt-0.5 text-[12px] leading-snug font-medium text-muted-foreground">{copy.detail}</p>
        </div>

        {showClock && (
          <div className="shrink-0 rounded-xl border border-[#e6dfd2] bg-white/65 px-3 py-2 text-right">
            <span
              className={cn(
                'font-display block text-[1.7rem] leading-none font-semibold tabular-nums',
                urgency === 'danger' && 'animate-soft-pulse text-destructive',
                urgency === 'warn' && 'text-[#a8641f]',
                urgency === 'calm' && 'text-foreground',
              )}
              aria-live="off"
            >
              {formatClock(room.clock.remainingMs)}
            </span>
            <span className="mt-1 block text-[9.5px] leading-none font-bold whitespace-nowrap text-muted-foreground">
              {seatText(metadata, room.turn)} còn
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Session (inside Suspense; all params + clientId resolved)           */
/* ------------------------------------------------------------------ */

interface RoomSessionProps {
  mode: RoomMode;
  roomId: string;
  clientId: string;
  initialConfig: RoomConfig;
}

function RoomSession({ mode, roomId, clientId, initialConfig }: RoomSessionProps) {
  const room = useRoom({ roomId, mode, clientId, initialConfig });
  const metadata = getGameMetadata(room.config.gameId);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Keep the address bar bookmarkable/shareable with the live game + config.
  const cfgGame = room.config.gameId;
  const cfgRule = room.config.caroRule;
  const cfgSize = room.config.caroSize;
  const cfgTurn = room.config.turnSeconds;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const search = buildRoomSearch(
      { gameId: cfgGame, caroRule: cfgRule, caroSize: cfgSize, turnSeconds: cfgTurn },
      mode === 'local' ? { mode: 'local' } : { roomId: room.roomId },
    );
    const next = `${window.location.pathname}?${search}`;
    const current = `${window.location.pathname}${window.location.search}`;
    if (next !== current) {
      window.history.replaceState(window.history.state, '', next);
    }
  }, [mode, room.roomId, cfgGame, cfgRule, cfgSize, cfgTurn]);

  const handleCopyInvite = async () => {
    if (typeof window === 'undefined') return;
    const url = buildInviteUrl(window.location.origin, room.roomId, room.config);
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      toast.success('Đã sao chép link mời! Gửi cho đối thủ là vào ván liền 🎉');
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    } else {
      toast.error('Không sao chép tự động được — bạn copy link trên thanh địa chỉ nhé!');
    }
  };

  if (!room.ready) {
    return (
      <ConnectingView
        mode={mode}
        roomId={room.roomId}
        syncStatus={room.syncStatus}
        syncKindLabel={room.syncKindLabel}
      />
    );
  }

  const snapshot = room.snapshot!;
  const isCaro = room.config.gameId === 'caro';
  const canMove =
    !room.status.over &&
    !room.clock.expired &&
    !room.pending.undo &&
    (room.isLocal || room.myRole === room.turn);
  const participantCount = room.isLocal ? 0 : Math.max(room.participants.length, 1);

  const handleMove = (move: unknown) => {
    const ok = room.actions.move(move);
    if (!ok) {
      sfx.error();
      return;
    }
    if (room.isLocal && !room.status.over) {
      // Move sound is triggered by snapshot transitions in useRoom.
    }
  };

  const handleCaroMove = (move: CaroMove) => handleMove(move);
  const handleChessMove = (move: ChessMove) => handleMove(move);

  const headline = statusCopy(metadata, room.status, room.turn, room.myRole, room.isLocal);
  const mobileUrgency = room.clock.running
    ? clockUrgency(room.clock.remainingMs, room.turnClock.durationMs)
    : 'calm';

  return (
    <div className="min-h-dvh lg:flex lg:h-dvh lg:min-h-0 lg:flex-col lg:overflow-hidden">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-4 pb-6 sm:px-6 lg:min-h-0 lg:pt-3.5 lg:pb-3 2xl:max-w-[1240px]">
        <RoomHeader
          mode={mode}
          roomId={room.roomId}
          config={room.config}
          metadata={metadata}
          seats={snapshot.seats}
          turn={room.turn}
          status={room.status}
          myRole={room.myRole}
          participantsCount={participantCount}
          syncStatus={room.syncStatus}
          syncKindLabel={room.syncKindLabel}
          copied={copied}
          onCopyInvite={() => {
            void handleCopyInvite();
          }}
        />

        <div className="grid items-start gap-5 lg:my-auto lg:min-h-0 lg:max-h-[840px] lg:flex-1 lg:grid-cols-[minmax(0,1fr)_332px] lg:grid-rows-[minmax(0,1fr)] lg:items-stretch lg:gap-4 xl:grid-cols-[minmax(0,1fr)_356px] xl:gap-5">
          {/* Board column */}
          <section className="flex min-h-0 min-w-0 flex-col">
            {/* Mobile glanceable clock / turn bar (players row in header already shows turn) */}
            {room.clock.running && !room.status.over && (
              <div className="mb-2.5 flex items-center justify-between gap-2 rounded-2xl border border-[#e5ded1] bg-white/65 px-3.5 py-2 lg:hidden">
                <span className="truncate text-xs font-bold text-foreground">
                  {headline.title} <span className="font-medium text-muted-foreground">· {seatText(metadata, room.turn)}</span>
                </span>
                <span
                  className={cn(
                    'font-display text-xl leading-none font-semibold tabular-nums',
                    mobileUrgency === 'danger' && 'text-destructive animate-soft-pulse',
                    mobileUrgency === 'warn' && 'text-[#a8641f]',
                  )}
                >
                  {formatClock(room.clock.remainingMs)}
                </span>
              </div>
            )}

            <div className="board-stage relative flex min-h-0 flex-1 items-center justify-center">
              <div className="board-fit relative w-full">
                <Card className="animate-board-pop border-[#e6dfd2] bg-white/45 p-3 sm:p-4">
                  {isCaro ? (
                    <CaroBoard
                      key={`caro-${snapshot.gameStartedAt}`}
                      state={room.state as CaroState}
                      interactive={canMove}
                      onMove={handleCaroMove}
                    />
                  ) : (
                    <ChessBoard
                      key={`chess-${snapshot.gameStartedAt}`}
                      state={room.state as ChessState}
                      interactive={canMove}
                      onMove={handleChessMove}
                    />
                  )}
                </Card>
                <FloatingReactions reactions={room.reactions} />
              </div>
            </div>

            <p className="mt-3 shrink-0 px-1 text-center text-[11px] leading-relaxed font-medium text-muted-foreground lg:hidden">
              {room.myRole === 'spectator' && !room.isLocal
                ? 'Bạn đang xem với tư cách khán giả — ván đấu tự đồng bộ theo thời gian thực.'
                : room.isLocal
                  ? 'Chơi chung một máy — chuyền tay thiết bị khi hết lượt nhé.'
                  : room.myRole === room.turn && !room.status.over
                    ? 'Đến lượt bạn — chạm bàn cờ để đi.'
                    : 'Ván đấu được đồng bộ trực tiếp giữa hai người chơi.'}
            </p>
          </section>

          {/* Sidebar */}
          <aside className="nice-scroll order-2 flex min-h-0 min-w-0 flex-col gap-3 lg:order-none lg:h-full lg:overflow-y-auto lg:pr-1">
            <div className="order-1 shrink-0">
              <StatusCard room={room} metadata={metadata} />
            </div>

            <QuickReactions
              onReact={room.actions.react}
              className="order-2 lg:sticky lg:bottom-0 lg:z-10 lg:order-4"
            />

            <Card className="order-3 flex min-h-0 flex-col border-[#e6dfd2] lg:order-2 lg:flex-1 lg:overflow-hidden">
              <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-1.5">
                <h3 className="font-display text-[15px] leading-none font-semibold tracking-[-0.01em] text-foreground">
                  Diễn biến ván
                </h3>
                <span className="text-[10px] font-semibold text-muted-foreground">
                  {isCaro
                    ? `${room.config.caroSize}×${room.config.caroSize} · ${
                        room.config.caroRule === 'freestyle' ? 'Freestyle' : 'Chặn 2 đầu'
                      }`
                    : 'Cờ vua chuẩn'}
                </span>
              </div>
              <div className="nice-scroll px-4 pb-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-3">
                {isCaro ? (
                  <CaroInfo state={room.state as CaroState} />
                ) : (
                  <ChessInfo state={room.state as ChessState} />
                )}
              </div>
            </Card>

            <div className="order-4 shrink-0 lg:order-3">
              <GameControls
                mode={mode}
                metadata={metadata}
                status={room.status}
                myRole={room.myRole}
                canUndo={room.historyLength > 0}
                pendingUndo={room.pending.undo}
                pendingDraw={room.pending.draw}
                pendingRematch={room.pending.rematch}
                actions={room.actions}
              />
            </div>
          </aside>
        </div>

        <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-dashed border-[#e0d8c9] px-1 pt-4 text-[11px] font-medium text-muted-foreground sm:flex-row lg:hidden">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary" /> Bàn Cờ — Caro &amp; Cờ Vua trực tuyến
          </span>
          <span className="inline-flex items-center gap-1.5">
            {mode === 'online' ? `Đồng bộ: ${room.syncKindLabel}` : 'Chế độ chơi chung một máy'}
          </span>
        </footer>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Entry component                                                     */
/* ------------------------------------------------------------------ */

export function RoomArena() {
  const searchParams = useSearchParams();
  const [clientId, setClientId] = useState('');

  useEffect(() => {
    setClientId(getOrCreateClientId());
  }, []);

  const queryString = searchParams.toString();
  const mode: RoomMode = searchParams.get('mode') === 'local' ? 'local' : 'online';
  const rawId = searchParams.get('id') ?? '';
  const normalizedId = normalizeRoomCode(rawId);
  const initialConfig = parseRoomConfig(new URLSearchParams(queryString));

  if (mode === 'online') {
    if (!rawId.trim()) {
      return (
        <InvalidRoomView
          title="Thiếu mã phòng"
          description="Link vào phòng cần có mã phòng, dạng /room?id=abcde&game=caro. Hãy quay về trang chủ để tạo phòng hoặc dán link mời đầy đủ nhé."
        />
      );
    }
    if (!isValidRoomCode(normalizedId)) {
      return (
        <InvalidRoomView
          title="Mã phòng không hợp lệ"
          description="Mã phòng chỉ gồm chữ thường, số và dấu gạch nối (3–24 ký tự). Hãy kiểm tra lại link mời hoặc tạo phòng mới từ trang chủ."
        />
      );
    }
  }

  if (!clientId) {
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <SoundToggle className="absolute top-4 right-4" />
          <Loader2 className="size-5 animate-spin text-primary" /> Đang chuẩn bị bàn cờ...
        </div>
      </div>
    );
  }

  return (
    <RoomSession
      key={`${mode}:${mode === 'local' ? 'local' : normalizedId}:${clientId}`}
      mode={mode}
      roomId={mode === 'local' ? 'local' : normalizedId}
      clientId={clientId}
      initialConfig={initialConfig}
    />
  );
}
