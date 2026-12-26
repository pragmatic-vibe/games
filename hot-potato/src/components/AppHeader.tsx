'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';

import { BombSprite } from '@/components/BombSprite';
import { MuteButton } from '@/components/MuteButton';

export function AppHeader({ right }: { right?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <Link
        href="/"
        aria-label="Về trang chủ BOM NỔ TRÊN TAY"
        className="group flex min-w-0 items-center gap-3 rounded-2xl focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#ff9a3d]/40 bg-[#1a1f45] shadow-ember transition group-hover:-translate-y-0.5">
          <BombSprite intensity={0.35} idle className="size-9" />
        </span>
        <span className="min-w-0">
          <span className="font-arcade block truncate text-lg leading-none font-extrabold text-[#fff6e6] text-glow-ember sm:text-2xl">
            BOM NỔ <span className="text-[#ffb347]">TRÊN TAY</span>
          </span>
          <span className="mt-0.5 hidden text-[10.5px] font-extrabold tracking-[0.22em] text-muted-foreground sm:block">
            HOT POTATO PARTY
          </span>
        </span>
      </Link>
      <div className="flex items-center gap-2">
        {right}
        <MuteButton />
      </div>
    </header>
  );
}
