'use client';

import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { sfx } from '@/core/sound';
import { cn } from '@/core/utils';

export function SoundToggle({ className }: { className?: string }) {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(sfx.isMuted());
  }, []);

  const handleToggle = () => {
    sfx.unlock();
    const next = sfx.toggleMuted();
    setMuted(next);
    if (!next) sfx.click();
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={handleToggle}
      aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
      aria-pressed={muted}
      title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
      className={cn(
        'size-10 rounded-full border border-[#e2dbcd] bg-white/65 text-muted-foreground shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] hover:bg-white hover:text-foreground',
        className,
      )}
    >
      {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
    </Button>
  );
}
