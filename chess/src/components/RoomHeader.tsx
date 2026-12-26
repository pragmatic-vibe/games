'use client';

import Link from 'next/link';
import { Check, Clock, Copy, Eye, Link2, Wifi, WifiOff } from 'lucide-react';

import { SoundToggle } from '@/components/SoundToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils';
import type { SyncStatus } from '@/core/room-sync';
import type {
  GameMetadata,
  GameStatus,
  PlayerRole,
  PlayerSlot,
  RoomConfig,
  RoomMode,
  RoomSeats,
} from '@/core/types';

interface RoomHeaderProps {
  mode: RoomMode;
  roomId: string;
  config: RoomConfig;
  metadata: GameMetadata;
  seats: RoomSeats;
  turn: PlayerSlot;
  status: GameStatus;
  myRole: PlayerRole;
  participantsCount: number;
  syncStatus: SyncStatus;
  syncKindLabel: string;
  copied: boolean;
  onCopyInvite: () => void;
}

export function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center rounded-2xl bg-primary shadow-[0_2px_0_0_#1d3b31]',
        small ? 'size-9' : 'size-10',
      )}
      aria-hidden="true"
    >
      <span className="absolute top-1.5 left-1.5 size-3.5 rounded-full bg-[#fffdf8]" />
      <span className="absolute right-1.5 bottom-1.5 size-3.5 rounded-full border-2 border-[#e8c58f]" />
    </span>
  );
}

function PlayerPill({
  slot,
  metadata,
  active,
  winner,
  isMe,
  local,
}: {
  slot: PlayerSlot;
  metadata: GameMetadata;
  active: boolean;
  winner: boolean;
  isMe: boolean;
  local: boolean;
}) {
  const seat = metadata.seats[slot];
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-xl border px-1.5 py-1 transition-colors',
        active && 'border-primary/30 bg-brand-jade-soft/80',
        winner && 'border-[#d8b37b] bg-brand-amber-soft',
        !active && !winner && 'border-transparent',
      )}
    >
      <span
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full border text-sm',
          seat.tone === 'dark'
            ? 'border-black/40 bg-[#2c2a27] text-[#fff8ea]'
            : 'border-[#cfc4b1] bg-white text-[#3a3227]',
          metadata.id === 'chess' && 'chess-glyph text-lg',
        )}
        aria-hidden="true"
      >
        {seat.symbol}
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <span className="text-[11.5px] leading-none font-extrabold text-foreground">{seat.label}</span>
          {isMe && !local && (
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[8.5px] leading-none font-bold text-primary">
              Bạn
            </span>
          )}
          {active && (
            <span
              className="size-1.5 animate-soft-pulse rounded-full bg-primary"
              aria-label="Đang đến lượt"
            />
          )}
          {winner && (
            <span className="text-[10px] leading-none font-extrabold text-[#8a5419]" aria-label="Người thắng">
              ♛
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[9.5px] leading-none font-semibold text-muted-foreground">
          <span className="sm:hidden">{slot === 'p1' ? 'P1' : 'P2'}</span>
          <span className="hidden sm:inline">
            {local ? (slot === 'p1' ? 'Người chơi 1' : 'Người chơi 2') : slot === 'p1' ? 'Chủ phòng · P1' : 'Khách · P2'}
          </span>
        </p>
      </div>
    </div>
  );
}

export function RoomHeader({
  mode,
  roomId,
  config,
  metadata,
  seats,
  turn,
  status,
  myRole,
  participantsCount,
  syncStatus,
  syncKindLabel,
  copied,
  onCopyInvite,
}: RoomHeaderProps) {
  const local = mode === 'local';
  const seatCount = (seats.p1 ? 1 : 0) + (seats.p2 ? 1 : 0);
  const spectators = Math.max(0, participantsCount - seatCount);
  const connectionLabel =
    syncStatus === 'connected' ? 'Đã kết nối' : syncStatus === 'reconnecting' ? 'Đang kết nối lại...' : 'Đang kết nối...';

  return (
    <header className="mb-4 lg:mb-3">
      <div className="paper-card rounded-2xl border border-[#e5ded1] px-3 py-1.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <Link
            href="/"
            className="group inline-flex shrink-0 items-center gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label="Về trang chủ Bàn Cờ"
          >
            <BrandMark small />
            <span className="leading-none">
              <span className="font-display block text-[17px] leading-none font-semibold tracking-[-0.01em] text-foreground">
                Bàn Cờ
              </span>
              <span className="mt-0.5 hidden text-[8.5px] leading-none font-bold tracking-[0.18em] text-muted-foreground uppercase sm:block">
                Caro &amp; Cờ Vua
              </span>
            </span>
          </Link>

          <span className="hidden h-6 w-px shrink-0 bg-[#e7e0d3] sm:block" aria-hidden="true" />

          <Badge variant="outline" className="gap-1 px-2 py-0.5 text-[10.5px] tracking-normal normal-case">
            {metadata.id === 'chess' ? '♞' : '●'} {metadata.name}
          </Badge>

          {local ? (
            <Badge variant="jade" className="gap-1.5 px-2.5 py-1 text-[10.5px] tracking-normal normal-case">
              Chơi chung một máy
            </Badge>
          ) : (
            <>
              <Badge variant="outline" className="gap-1 px-2 py-0.5 font-mono text-[10.5px] tracking-normal normal-case">
                <span className="text-muted-foreground">#</span>
                {roomId.toUpperCase()}
              </Badge>
              <Button
                type="button"
                variant={copied ? 'default' : 'outline'}
                size="sm"
                onClick={onCopyInvite}
                className="h-8 rounded-lg px-2.5 text-[11px]"
              >
                {copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
                {copied ? 'Đã chép link' : 'Copy link mời'}
              </Button>
              <span
                className="inline-flex items-center gap-1 rounded-full border border-[#e3dccd] bg-white/60 px-2 py-1 text-[10px] font-bold text-muted-foreground"
                title={`Đồng bộ: ${syncKindLabel}`}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    syncStatus === 'connected' ? 'bg-[#2f8f63]' : 'animate-pulse bg-[#c9853f]',
                  )}
                  aria-hidden="true"
                />
                {syncStatus === 'connected' ? (
                  <Wifi className="size-3 text-[#2f8f63]" />
                ) : (
                  <WifiOff className="size-3 text-[#c9853f]" />
                )}
                {connectionLabel}
              </span>
            </>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
            <PlayerPill
              slot="p1"
              metadata={metadata}
              active={!status.over && turn === 'p1'}
              winner={status.over && status.winner === 'p1'}
              isMe={!local && myRole === 'p1'}
              local={local}
            />
            <span className="px-0.5 text-[9.5px] font-bold tracking-wider text-muted-foreground/70 uppercase">
              vs
            </span>
            <PlayerPill
              slot="p2"
              metadata={metadata}
              active={!status.over && turn === 'p2'}
              winner={status.over && status.winner === 'p2'}
              isMe={!local && myRole === 'p2'}
              local={local}
            />

            {!local && (
              <div className="ml-0.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="muted" className="gap-1 px-2 py-1 text-[10px] tracking-normal normal-case">
                  <Eye className="size-3" />
                  <span className="sm:hidden">{Math.max(1, participantsCount)}</span>
                  <span className="hidden sm:inline">{Math.max(1, participantsCount)} đang xem</span>
                </Badge>
                {myRole === 'spectator' && (
                  <Badge variant="secondary" className="px-2 py-1 text-[10px] tracking-normal normal-case">
                    Khán giả
                  </Badge>
                )}
                {spectators > 0 && myRole !== 'spectator' && (
                  <Badge
                    variant="secondary"
                    className="hidden px-2 py-1 text-[10px] tracking-normal normal-case sm:inline-flex"
                  >
                    +{spectators} khán giả
                  </Badge>
                )}
              </div>
            )}
            <SoundToggle className="size-9" />
          </div>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-t border-dashed border-[#e7e0d3] px-0.5 pt-1 text-[9.5px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3" />
            {config.turnSeconds > 0 ? `${config.turnSeconds} giây / lượt` : 'Không giới hạn thời gian'}
            {metadata.id === 'caro' &&
              ` · Bàn ${config.caroSize}×${config.caroSize} · ${
                config.caroRule === 'freestyle' ? 'Freestyle' : 'Chặn 2 đầu'
              }`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {local ? (
              <>
                <Link2 className="size-3" /> Không cần mạng
              </>
            ) : (
              <>
                <Copy className="size-3" /> Gửi link cho đối thủ để vào cùng ván
              </>
            )}
          </span>
        </div>
      </div>
    </header>
  );
}
