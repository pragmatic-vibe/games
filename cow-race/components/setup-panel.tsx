'use client';

import {
  ChevronRight,
  Coffee,
  Info,
  ListOrdered,
  Lock,
  PartyPopper,
  Play,
  Settings2,
  Share2,
  Shuffle,
  Sparkles,
  Timer,
  Trophy,
  UtensilsCrossed,
} from 'lucide-react';

import { Hint } from '@/components/hint';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  DURATION_OPTIONS,
  MAX_COWS,
  MIN_COWS,
  QUICK_PRESETS,
  type QuickPreset,
} from '@/lib/entries';
import type { RaceDuration, RaceMode, RaceStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const PRESET_ICONS: Record<string, typeof Coffee> = {
  coffee: Coffee,
  lunch: UtensilsCrossed,
  weekend: PartyPopper,
};

interface SetupPanelProps {
  rawText: string;
  entryCount: number;
  durationSec: RaceDuration;
  mode: RaceMode;
  removeWinner: boolean;
  locked: boolean;
  status: RaceStatus;
  activePresetId: string | null;
  shareLabel?: string;
  onTextChange: (raw: string) => void;
  onApplyPreset: (preset: QuickPreset) => void;
  onDurationChange: (value: RaceDuration) => void;
  onModeChange: (value: RaceMode) => void;
  onRemoveWinnerChange: (value: boolean) => void;
  onShuffle: () => void;
  onStart: () => void;
  onShare: () => void;
}

export function SetupPanel({
  rawText,
  entryCount,
  durationSec,
  mode,
  removeWinner,
  locked,
  status,
  activePresetId,
  shareLabel = 'Tạo link chia sẻ',
  onTextChange,
  onApplyPreset,
  onDurationChange,
  onModeChange,
  onRemoveWinnerChange,
  onShuffle,
  onStart,
  onShare,
}: SetupPanelProps) {
  const tooFewCows = entryCount < MIN_COWS;
  const startHint = tooFewCows
    ? `Cần ít nhất ${MIN_COWS} chú bò để mở đường đua nhé!`
    : locked
      ? 'Đang khóa trong lúc đua — chờ bò về đích rồi tính tiếp nhé!'
      : null;
  const lockHint = locked ? 'Đang khóa trong lúc đua — chờ bò về đích nhé!' : null;
  const selectedDuration = DURATION_OPTIONS.find((option) => option.value === durationSec) ?? DURATION_OPTIONS[1];

  const startLabel =
    status === 'countdown'
      ? 'Chuẩn bị ỤM BÒ...'
      : status === 'racing'
        ? 'Bò đang phi...'
        : status === 'finished'
          ? 'Đã về đích!'
          : 'Bắt đầu đua!';

  return (
    <Card className="overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker">
      <CardHeader className="border-b border-dashed border-[#ecd9b8] bg-gradient-to-r from-[#fff4dc] via-[#fffaf0] to-[#fffdf8] pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-2xl">
              <span className="grid size-9 place-items-center rounded-xl bg-[#ffe3a9] text-[#8a4f0d] shadow-[0_3px_0_#e4bf79]">
                <Settings2 className="size-5" />
              </span>
              Thiết lập đường đua
            </CardTitle>
            <p className="mt-1.5 text-[13px] font-semibold text-muted-foreground">
              Nhập danh sách, chọn luật chơi rồi bấm ỤM BÒ thôi!
            </p>
          </div>
          <Badge variant={tooFewCows ? 'pink' : 'green'} className="mt-1 shrink-0 px-3 py-1 text-xs">
            {entryCount} chú bò
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* 1. Entries */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="cow-list-input" className="text-[15px]">
              Danh sách người chơi / ý kiến
            </Label>
            <span className="text-[11px] font-bold text-muted-foreground">Tự động lưu trên máy</span>
          </div>
          <Textarea
            id="cow-list-input"
            value={rawText}
            onChange={(event) => onTextChange(event.target.value)}
            disabled={locked}
            rows={7}
            maxLength={6000}
            spellCheck={false}
            placeholder={'Mỗi dòng một cái tên...\nVí dụ:\nAn\nBình\nChi\nDũng'}
            className="min-h-[168px] resize-y text-[15px] leading-7"
            aria-describedby="cow-list-hint"
          />
          <div id="cow-list-hint" className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
            {tooFewCows ? (
              <span className="text-[#c2364d]">Cần ít nhất {MIN_COWS} dòng để bắt đầu nhé!</span>
            ) : (
              <span className="text-muted-foreground">
                Mỗi dòng là một chú bò · tối đa {MAX_COWS} chú
              </span>
            )}
            <span className="text-muted-foreground/80">Xuống dòng để thêm bò mới</span>
          </div>
        </section>

        {/* 2. Quick presets */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[#d97706]" />
            <h3 className="text-[15px] font-extrabold text-brand-brown">Mẫu nhanh</h3>
            <span className="text-xs font-semibold text-muted-foreground">Chọn mẫu có sẵn cho nhanh</span>
          </div>
          <div className="grid gap-2">
            {QUICK_PRESETS.map((preset) => {
              const Icon = PRESET_ICONS[preset.id] ?? Sparkles;
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={locked}
                  onClick={() => onApplyPreset(preset)}
                  className={cn(
                    'group flex w-full items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-left transition-all',
                    active
                      ? 'border-primary/70 bg-[#ebf8ea] shadow-[0_3px_0_0_#bfe2b8]'
                      : 'border-[#ecd9b8] bg-white/80 hover:-translate-y-0.5 hover:border-[#d5b47c] hover:bg-[#fff8ea] hover:shadow-[0_3px_0_0_#e2c694]',
                    locked && 'cursor-not-allowed opacity-55 hover:translate-y-0 hover:border-[#ecd9b8] hover:shadow-none',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-9 shrink-0 place-items-center rounded-xl',
                      active ? 'bg-primary text-white' : 'bg-[#fff0d2] text-[#a35f12]',
                    )}
                  >
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-brand-brown">{preset.label}</span>
                    <span className="block truncate text-[11.5px] font-semibold text-muted-foreground">{preset.hint}</span>
                  </span>
                  <ChevronRight
                    className={cn(
                      'size-4 shrink-0 transition-transform',
                      active ? 'text-primary' : 'text-[#b79a72] group-hover:translate-x-0.5',
                    )}
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Race customisation */}
        <section className="space-y-4 rounded-2xl border-2 border-dashed border-[#ead6b2] bg-[#fffaf0] p-3.5">
          <div className="flex items-center gap-2">
            <Timer className="size-4 text-[#2f9b50]" />
            <h3 className="text-[15px] font-extrabold text-brand-brown">Tùy chỉnh đường đua</h3>
            {locked && (
              <Badge variant="muted" className="ml-auto gap-1 normal-case tracking-normal">
                <Lock className="size-3" /> Đang khóa
              </Badge>
            )}
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-[13.5px]">Thời lượng</Label>
              <span className="text-[11.5px] font-bold text-muted-foreground">{selectedDuration.hint}</span>
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Chọn thời lượng cuộc đua">
              {DURATION_OPTIONS.map((option) => {
                const active = durationSec === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={locked}
                    aria-pressed={active}
                    onClick={() => onDurationChange(option.value)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-2 py-2 text-center transition-all',
                      active
                        ? 'border-primary bg-primary text-white shadow-[0_3px_0_0_#1f6d38]'
                        : 'border-[#e6cfa5] bg-white/85 text-brand-brown hover:border-[#cfae74] hover:bg-white',
                      locked && !active && 'opacity-50',
                      locked && 'cursor-not-allowed',
                    )}
                  >
                    <span className="text-base leading-none">{option.emoji}</span>
                    <span className="text-sm font-extrabold leading-tight">{option.label}</span>
                    <span className={cn('text-[11px] font-bold', active ? 'text-white/85' : 'text-muted-foreground')}>
                      {option.value} giây
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode */}
          <div className="space-y-2">
            <Label className="text-[13.5px]">Chế độ</Label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Chọn chế độ đua">
              <button
                type="button"
                disabled={locked}
                aria-pressed={mode === 'winner'}
                onClick={() => onModeChange('winner')}
                className={cn(
                  'flex items-start gap-2 rounded-xl border-2 px-3 py-2.5 text-left transition-all',
                  mode === 'winner'
                    ? 'border-[#e07a20] bg-[#fff1dc] text-brand-brown shadow-[0_3px_0_0_#f0c18a]'
                    : 'border-[#e6cfa5] bg-white/85 text-brand-brown-soft hover:border-[#cfae74] hover:bg-white',
                  locked && 'cursor-not-allowed',
                  locked && mode !== 'winner' && 'opacity-50',
                )}
              >
                <Trophy className={cn('mt-0.5 size-4 shrink-0', mode === 'winner' ? 'text-[#d97706]' : 'text-[#b79a72]')} />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-extrabold leading-tight">Chọn 1 người thắng</span>
                  <span className="mt-0.5 block text-[11px] font-semibold leading-snug text-muted-foreground">
                    Chú bò đầu tiên về đích là người thắng cuộc
                  </span>
                </span>
              </button>
              <button
                type="button"
                disabled={locked}
                aria-pressed={mode === 'ranking'}
                onClick={() => onModeChange('ranking')}
                className={cn(
                  'flex items-start gap-2 rounded-xl border-2 px-3 py-2.5 text-left transition-all',
                  mode === 'ranking'
                    ? 'border-[#3b82f6] bg-[#edf6ff] text-brand-brown shadow-[0_3px_0_0_#b7d6fb]'
                    : 'border-[#e6cfa5] bg-white/85 text-brand-brown-soft hover:border-[#cfae74] hover:bg-white',
                  locked && 'cursor-not-allowed',
                  locked && mode !== 'ranking' && 'opacity-50',
                )}
              >
                <ListOrdered className={cn('mt-0.5 size-4 shrink-0', mode === 'ranking' ? 'text-[#2f7fe0]' : 'text-[#b79a72]')} />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-extrabold leading-tight">Xếp hạng toàn bộ</span>
                  <span className="mt-0.5 block text-[11px] font-semibold leading-snug text-muted-foreground">
                    Chờ tất cả bò về đích rồi xếp hạng 1–2–3...
                  </span>
                </span>
              </button>
            </div>
          </div>

          {/* Remove winner switch */}
          <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#ecd9b8] bg-white/75 px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="remove-winner-switch" className="cursor-pointer text-[13.5px] leading-snug">
                  Loại bò thắng khỏi danh sách sau khi đua
                </Label>
                <Hint content="Bật kiểu chơi loại dần: quán quân ván này sẽ được rút khỏi danh sách để ván sau đấu tiếp với các chú bò còn lại.">
                  <Info className="size-3.5 text-muted-foreground" />
                </Hint>
              </div>
              <p className="mt-0.5 text-[11.5px] font-semibold text-muted-foreground">
                Kiểu loại dần — chơi vui kiểu “ai trả tiền cà phê?”
              </p>
            </div>
            <Switch
              id="remove-winner-switch"
              checked={removeWinner}
              disabled={locked}
              onCheckedChange={onRemoveWinnerChange}
              aria-label="Loại bò thắng khỏi danh sách sau khi đua"
            />
          </div>
        </section>

        {/* 4. Actions */}
        <section className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <Hint content={lockHint ?? 'Xào lại thứ tự danh sách để đổi vận may cho các chú bò'} className="block w-full">
              <Button
                type="button"
                variant="outline"
                disabled={locked || entryCount < 2}
                onClick={onShuffle}
                className="h-11 w-full rounded-xl px-3 text-[13px]"
              >
                <Shuffle className="size-4" />
                Trộn danh sách
              </Button>
            </Hint>
            <Hint
              content={
                lockHint ??
                'Mã hoá danh sách + mã may mắn vào đường link — bạn bè mở là thấy đúng đường đua và cùng kết quả!'
              }
              className="block w-full"
            >
              <Button
                type="button"
                variant="outline"
                disabled={locked || entryCount < 2}
                onClick={onShare}
                className="h-11 w-full rounded-xl px-3 text-[13px]"
              >
                <Share2 className="size-4" />
                {shareLabel}
              </Button>
            </Hint>
          </div>

          <Hint content={startHint} className="block w-full" side="top">
            <Button
              type="button"
              variant="default"
              size="xl"
              disabled={locked || tooFewCows}
              onClick={onStart}
              className="h-14 w-full rounded-2xl text-lg tracking-tight"
            >
              {status === 'idle' ? <Play className="size-5 fill-current" /> : <Sparkles className="size-5" />}
              {startLabel}
            </Button>
          </Hint>
          {tooFewCows && !locked && (
            <p className="text-center text-xs font-bold text-[#c2364d]">
              Thêm ít nhất {MIN_COWS} chú bò để bấm “Bắt đầu đua!” nhé!
            </p>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
