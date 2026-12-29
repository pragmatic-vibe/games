'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Volume2, VolumeX } from 'lucide-react';

import { CowAvatar } from '@/components/cow-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AppHeaderProps {
  muted: boolean;
  onToggleMute: () => void;
  subtitle?: string;
  children?: ReactNode;
}

/** Shared brand header for the local home page and watch-party rooms. */
export function AppHeader({ muted, onToggleMute, subtitle, children }: AppHeaderProps) {
  return (
    <header className="mb-6 flex flex-col gap-4 lg:mb-3 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
      <div className="flex items-center gap-3 sm:gap-4">
        <Link
          href="/"
          aria-label="Về trang chủ Đua Bò ỤM BÒ"
          className="relative grid size-16 shrink-0 place-items-center rounded-[1.4rem] border-2 border-[#f0d9ad] bg-[#fff8e8] shadow-sticker-sm transition hover:-translate-y-0.5 sm:size-20 lg:size-14"
        >
          <CowAvatar index={0} name="Bò nhà" title="Bò nhà" seed={2026} className="size-14 sm:size-[68px] lg:size-11" />
          <span className="absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full border-2 border-white bg-[#ffd23f] text-sm shadow-[0_2px_0_#c99b19] lg:size-6 lg:text-xs">
            💥
          </span>
        </Link>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="title-cow text-[2.2rem] leading-none font-extrabold sm:text-5xl lg:text-3xl xl:text-4xl">
              <Link href="/">Đua Bò ỤM BÒ</Link>
            </h1>
            <Badge
              variant="pink"
              className="hidden gap-1 border-[#e47a9b] bg-[#ffe1ea] px-2.5 py-1 text-[10.5px] tracking-normal sm:inline-flex"
            >
              🐄 Vui là chính
            </Badge>
          </div>
          <p className="mt-2 max-w-2xl text-[13px] font-bold leading-relaxed text-[#6d4b2d] sm:text-[15px] lg:mt-0.5 lg:text-xs">
            {subtitle ??
              'Nhập danh sách, cổ vũ chú bò cưng rồi hô ỤM BÒ! — xem ai cán đích đầu tiên 🏁'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {children}
        <Button
          type="button"
          variant="outline"
          onClick={onToggleMute}
          aria-pressed={muted}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className={cn(
            'h-10 rounded-2xl border-2 px-4 text-xs font-extrabold',
            muted
              ? 'border-[#e6cfa5] bg-white/80 text-muted-foreground'
              : 'border-primary/50 bg-[#ebf8ea] text-[#1f6d38]',
          )}
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          {muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        </Button>
      </div>
    </header>
  );
}
