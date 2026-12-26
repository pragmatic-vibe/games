'use client';

import { Flame, Shuffle, Skull, Smile, Timer, Zap } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { CHALLENGE_MODES, FUSE_PRESETS } from '@/lib/types';
import type { ChallengeMode, FusePresetId, RoomSettings } from '@/lib/types';
import { cn } from '@/lib/utils';

interface LobbySettingsProps {
  settings: RoomSettings;
  onChange: (partial: Partial<RoomSettings>) => void;
  disabled?: boolean;
  className?: string;
}

const FUSE_ICONS: Record<FusePresetId, typeof Zap> = {
  fast: Zap,
  medium: Timer,
  tense: Flame,
};

const MODE_ICONS: Record<ChallengeMode, typeof Smile> = {
  mixed: Shuffle,
  easy: Smile,
  wild: Skull,
};

export function LobbySettings({ settings, onChange, disabled = false, className }: LobbySettingsProps) {
  return (
    <Card className={cn('glow-card border-white/10', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-xl">
          <span className="grid size-9 place-items-center rounded-xl border border-[#ffd23f]/30 bg-[#ffd23f]/10 text-[#ffd23f]">
            <Shuffle className="size-4.5" />
          </span>
          Luật chơi
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Fuse duration */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#ffe9c7]">⏱️ Thời lượng ngòi nổ</h3>
            <span className="text-[10.5px] font-bold text-muted-foreground">Bí mật — không ai biết trước!</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(FUSE_PRESETS) as FusePresetId[]).map((presetId) => {
              const preset = FUSE_PRESETS[presetId];
              const Icon = FUSE_ICONS[presetId];
              const active = settings.fusePreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => onChange({ fusePreset: presetId })}
                  className={cn(
                    'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-2.5 text-center transition',
                    active
                      ? 'border-[#ff9a3d] bg-[#ff7a1a]/15 shadow-ember'
                      : 'border-white/10 bg-white/[0.04] hover:border-white/25',
                    disabled && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <Icon className={cn('size-4', active ? 'text-[#ffb347]' : 'text-muted-foreground')} />
                  <span className={cn('text-xs font-extrabold', active ? 'text-[#ffd9b0]' : 'text-foreground')}>
                    {preset.label}
                  </span>
                  <span className="text-[10.5px] font-bold text-muted-foreground">{preset.rangeLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Challenge mode */}
        <div>
          <h3 className="mb-2 text-sm font-extrabold text-[#ffe9c7]">🎯 Kiểu thử thách</h3>
          <div className="space-y-2">
            {(Object.keys(CHALLENGE_MODES) as ChallengeMode[]).map((modeId) => {
              const mode = CHALLENGE_MODES[modeId];
              const Icon = MODE_ICONS[modeId];
              const active = settings.challengeMode === modeId;
              return (
                <button
                  key={modeId}
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => onChange({ challengeMode: modeId })}
                  className={cn(
                    'flex min-h-13 w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition',
                    active
                      ? 'border-[#ff9a3d] bg-[#ff7a1a]/15 shadow-ember'
                      : 'border-white/10 bg-white/[0.04] hover:border-white/25',
                    disabled && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-9 shrink-0 place-items-center rounded-xl border',
                      active
                        ? 'border-[#ff9a3d]/50 bg-[#ff7a1a]/15 text-[#ffb347]'
                        : 'border-white/10 bg-white/[0.04] text-muted-foreground',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className={cn('block text-sm font-extrabold', active ? 'text-[#ffd9b0]' : 'text-foreground')}>
                      {mode.label}
                    </span>
                    <span className="block text-[11px] leading-snug font-semibold text-muted-foreground">
                      {mode.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Punishments toggle */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-white/10 bg-white/[0.04] px-3.5 py-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#ffe9c7]">😜 Hình phạt hài hước</p>
            <p className="mt-0.5 text-[11px] leading-snug font-semibold text-muted-foreground">
              Ai ôm bom sẽ nhận thẻ hình phạt vui nhộn (25 thẻ).
            </p>
          </div>
          <Switch
            checked={settings.punishmentsEnabled}
            disabled={disabled}
            onCheckedChange={(checked) => onChange({ punishmentsEnabled: checked })}
            aria-label="Bật/tắt hình phạt hài hước"
          />
        </div>

        {disabled && (
          <p className="rounded-xl border border-dashed border-white/15 bg-black/20 px-3 py-2 text-center text-[11px] font-bold text-muted-foreground">
            Chỉ chủ phòng mới đổi được luật chơi — bạn cứ thư giãn chờ nhé!
          </p>
        )}
      </CardContent>
    </Card>
  );
}
