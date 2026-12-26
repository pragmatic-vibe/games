'use client';

import { Volume2, VolumeX } from 'lucide-react';

import { useSound } from '@/components/SoundProvider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function MuteButton({ className }: { className?: string }) {
  const { muted, toggleMute } = useSound();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggleMute}
      aria-pressed={muted}
      aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
      className={cn(
        'h-11 gap-2 rounded-full border-2 px-4 text-xs font-extrabold',
        muted
          ? 'border-white/15 bg-white/5 text-muted-foreground'
          : 'border-[#ffd23f]/45 bg-[#ffd23f]/10 text-[#ffe27a] hover:bg-[#ffd23f]/15',
        className,
      )}
    >
      {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      <span className="hidden sm:inline">{muted ? 'Bật âm thanh' : 'Tắt âm thanh'}</span>
    </Button>
  );
}
