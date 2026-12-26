'use client';

import { useState } from 'react';
import { ArrowLeftRight, Eye, Flag, Handshake, Loader2, RotateCcw, RefreshCw, Scale } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getGameMetadata } from '@/core/game-registry';
import type { RoomActions } from '@/core/use-room';
import type {
  GameMetadata,
  GameStatus,
  PendingDraw,
  PendingRematch,
  PendingUndo,
  PlayerRole,
  PlayerSlot,
  RoomMode,
} from '@/core/types';

type ControlActions = Pick<
  RoomActions,
  | 'requestUndo'
  | 'respondUndo'
  | 'offerDraw'
  | 'respondDraw'
  | 'resign'
  | 'offerRematch'
  | 'respondRematch'
  | 'switchGame'
>;

interface GameControlsProps {
  mode: RoomMode;
  metadata: GameMetadata;
  status: GameStatus;
  myRole: PlayerRole;
  canUndo: boolean;
  pendingUndo: PendingUndo | null;
  pendingDraw: PendingDraw | null;
  pendingRematch: PendingRematch | null;
  actions: ControlActions;
}

function seatLabel(metadata: GameMetadata, slot: PlayerSlot): string {
  return `${metadata.seats[slot].symbol} ${metadata.seats[slot].label}`;
}

function PendingPanel({
  icon,
  title,
  message,
  waiting,
  onAccept,
  onDecline,
  acceptLabel = 'Đồng ý',
}: {
  icon: React.ReactNode;
  title: string;
  message: string;
  waiting?: boolean;
  onAccept?: () => void;
  onDecline?: () => void;
  acceptLabel?: string;
}) {
  const actionable = !waiting && Boolean(onAccept && onDecline);

  return (
    <div className="rounded-xl border border-[#e6cfa8] bg-[#fbf2e2] px-2.5 py-2" role="status" aria-live="polite">
      <div className="flex items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f3dfc0] text-[#8a5419]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] leading-tight font-extrabold text-[#5e3a14]">{title}</p>
          <p className="mt-0.5 text-[11px] leading-snug font-medium text-[#7a5a36]">{message}</p>
        </div>
        {actionable && (
          <div className="flex shrink-0 flex-col gap-1.5">
            <Button
              type="button"
              size="sm"
              onClick={onAccept}
              className="h-8 rounded-lg px-2.5 text-[10.5px]"
            >
              {acceptLabel}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onDecline}
              className="h-8 rounded-lg px-2.5 text-[10.5px]"
            >
              Từ chối
            </Button>
          </div>
        )}
        {waiting && (
          <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[#9a7448]">
            <Loader2 className="size-3 animate-spin" />
            Đang chờ...
          </span>
        )}
      </div>
    </div>
  );
}

export function GameControls({
  mode,
  metadata,
  status,
  myRole,
  canUndo,
  pendingUndo,
  pendingDraw,
  pendingRematch,
  actions,
}: GameControlsProps) {
  const [resignOpen, setResignOpen] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);

  const local = mode === 'local';
  const isPlayer = local || myRole === 'p1' || myRole === 'p2';
  const mySeat: PlayerSlot | null = local ? null : myRole === 'spectator' ? null : myRole;
  const otherMetadata = getGameMetadata(metadata.id === 'caro' ? 'chess' : 'caro');

  const pendingBlocks = Boolean(pendingUndo || pendingDraw || pendingRematch);

  const renderPending = () => {
    const panels: React.ReactNode[] = [];

    if (pendingUndo) {
      const isRequester = !local && mySeat === pendingUndo.from;
      const isOpponent =
        !local && (mySeat === 'p1' || mySeat === 'p2') && mySeat !== pendingUndo.from;
      panels.push(
        <PendingPanel
          key="undo"
          icon={<RotateCcw className="size-3.5" />}
          title="Yêu cầu hoàn tác"
          message={
            isOpponent
              ? 'Đối thủ muốn hoàn tác nước vừa đi.'
              : isRequester
                ? 'Bạn đã gửi yêu cầu hoàn tác nước vừa đi.'
                : `${seatLabel(metadata, pendingUndo.from)} muốn hoàn tác nước vừa đi.`
          }
          waiting={!isOpponent}
          onAccept={isOpponent ? () => actions.respondUndo(true) : undefined}
          onDecline={isOpponent ? () => actions.respondUndo(false) : undefined}
          acceptLabel="Đồng ý hoàn tác"
        />,
      );
    }

    if (pendingDraw) {
      const isRequester = !local && mySeat === pendingDraw.from;
      const isOpponent =
        !local && (mySeat === 'p1' || mySeat === 'p2') && mySeat !== pendingDraw.from;
      panels.push(
        <PendingPanel
          key="draw"
          icon={<Handshake className="size-3.5" />}
          title="Đề nghị hòa"
          message={
            isOpponent
              ? 'Đối thủ đề nghị hòa. Đồng ý kết thúc?'
              : isRequester
                ? 'Bạn đã đề nghị hòa — đi nước tiếp theo sẽ rút lại đề nghị.'
                : `${seatLabel(metadata, pendingDraw.from)} đề nghị hòa.`
          }
          waiting={!isOpponent}
          onAccept={isOpponent ? () => actions.respondDraw(true) : undefined}
          onDecline={isOpponent ? () => actions.respondDraw(false) : undefined}
          acceptLabel="Đồng ý hòa"
        />,
      );
    }

    if (pendingRematch) {
      const isRequester = !local && mySeat === pendingRematch.from;
      const isOpponent =
        !local && (mySeat === 'p1' || mySeat === 'p2') && mySeat !== pendingRematch.from;
      panels.push(
        <PendingPanel
          key="rematch"
          icon={<RefreshCw className="size-3.5" />}
          title="Rủ chơi ván mới"
          message={
            isOpponent
              ? 'Đối thủ rủ chơi thêm ván nữa.'
              : isRequester
                ? 'Bạn đã rủ chơi ván mới.'
                : `${seatLabel(metadata, pendingRematch.from)} muốn chơi ván mới.`
          }
          waiting={!isOpponent}
          onAccept={isOpponent ? () => actions.respondRematch(true) : undefined}
          onDecline={isOpponent ? () => actions.respondRematch(false) : undefined}
          acceptLabel="Chơi ván mới"
        />,
      );
    }

    if (panels.length === 0) return null;
    return <div className="space-y-2">{panels}</div>;
  };

  if (!isPlayer) {
    return (
      <Card className="shrink-0 border-[#e6dfd2]">
        <div className="flex items-start gap-2.5 p-3">
          <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-brand-jade-soft text-primary">
            <Eye className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-foreground">Chế độ khán giả</p>
            <p className="mt-0.5 text-[11px] leading-relaxed font-medium text-muted-foreground">
              Bạn đang xem với tư cách khán giả — cổ vũ bằng reaction nhé!
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card className="shrink-0 border-[#e6dfd2]">
        <div className="space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-foreground">
              <span className="grid size-5 place-items-center rounded-md bg-brand-jade-soft text-primary">
                <Scale className="size-3" />
              </span>
              Điều khiển
            </span>
            <button
              type="button"
              onClick={() => setSwitchOpen(true)}
              disabled={!isPlayer}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-muted-foreground transition hover:bg-[#f2ede4] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
              title={`Đổi sang ${otherMetadata.name}`}
            >
              <ArrowLeftRight className="size-3" />
              Đổi sang {otherMetadata.name}
            </button>
          </div>

          {renderPending()}

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={actions.requestUndo}
              disabled={!isPlayer || status.over || !canUndo || pendingBlocks}
              className="h-10 justify-start gap-2 rounded-xl px-2.5 text-xs"
              title="Hoàn tác nước đi gần nhất (cần đối thủ đồng ý khi chơi online)"
            >
              <RotateCcw className="size-4 text-muted-foreground" />
              {local ? 'Hoàn tác' : 'Xin hoàn tác'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={actions.offerDraw}
              disabled={!isPlayer || status.over || pendingBlocks}
              className="h-10 justify-start gap-2 rounded-xl px-2.5 text-xs"
              title={local ? 'Kết thúc ván với kết quả hòa' : 'Gửi đề nghị hòa tới đối thủ'}
            >
              <Handshake className="size-4 text-muted-foreground" />
              {local ? 'Hòa ngay' : 'Cầu hòa'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setResignOpen(true)}
              disabled={!isPlayer || status.over}
              className="h-10 justify-start gap-2 rounded-xl px-2.5 text-xs text-destructive hover:border-destructive/40 hover:bg-[#fbf0ee] hover:text-destructive"
              title="Đầu hàng — đối thủ thắng ngay"
            >
              <Flag className="size-4" />
              Đầu hàng
            </Button>

            <Button
              type="button"
              variant={status.over && !pendingRematch ? 'default' : 'outline'}
              size="lg"
              onClick={actions.offerRematch}
              disabled={!isPlayer || !status.over || pendingRematch !== null}
              className="h-10 justify-start gap-2 rounded-xl px-2.5 text-xs"
              title="Bắt đầu ván mới với luật hiện tại"
            >
              <RefreshCw className="size-4" />
              Ván mới
            </Button>
          </div>

          {local && (
            <p className="text-center text-[10px] font-medium text-muted-foreground">
              Chơi chung một máy: mọi thao tác ở trên áp dụng ngay lập tức.
            </p>
          )}
        </div>
      </Card>

      {/* Resign dialog */}
      <Dialog open={resignOpen} onOpenChange={setResignOpen}>
        <DialogContent className="max-w-sm sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{local ? 'Ai xin thua?' : 'Đầu hàng?'}</DialogTitle>
            <DialogDescription>
              {local
                ? 'Chọn người xin thua — người còn lại sẽ thắng ván này ngay lập tức.'
                : 'Bạn chắc chắn muốn đầu hàng? Đối thủ sẽ thắng ngay và ván cờ kết thúc.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={() => setResignOpen(false)}>
              Ở lại chiến tiếp
            </Button>
            {local ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    actions.resign('p1');
                    setResignOpen(false);
                  }}
                >
                  {seatLabel(metadata, 'p1')} xin thua
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    actions.resign('p2');
                    setResignOpen(false);
                  }}
                >
                  {seatLabel(metadata, 'p2')} xin thua
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  actions.resign();
                  setResignOpen(false);
                }}
              >
                <Flag className="size-4" /> Xác nhận đầu hàng
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Switch game dialog */}
      <Dialog open={switchOpen} onOpenChange={setSwitchOpen}>
        <DialogContent className="max-w-sm sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Đổi sang {otherMetadata.name}?</DialogTitle>
            <DialogDescription>
              Ván {metadata.name} hiện tại sẽ bị thay thế bằng bàn {otherMetadata.name} mới tinh. Hai người
              chơi và thời gian mỗi lượt được giữ nguyên.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={() => setSwitchOpen(false)}>
              Giữ ván này
            </Button>
            <Button
              type="button"
              onClick={() => {
                actions.switchGame(otherMetadata.id);
                setSwitchOpen(false);
              }}
            >
              <ArrowLeftRight className="size-4" />
              Chuyển sang {otherMetadata.name}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
