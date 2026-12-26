'use client';

import type { ReactNode } from 'react';

import type { ChallengeData, Player } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface ChallengeViewProps<D extends ChallengeData> {
  data: D;
  players: Player[];
  holderId: string;
  onPass: (extra?: { targetId?: string }) => void;
  onWrong: () => void;
}

export const choiceButtonClass =
  'flex h-14 min-h-12 w-full items-center justify-center rounded-2xl border-2 border-white/12 bg-white/[0.06] px-4 py-2 text-center text-base leading-tight font-extrabold text-foreground transition hover:border-[#ff9a3d]/60 hover:bg-[#ff7a1a]/10 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 sm:text-lg';

export function Prompt({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-center text-[15px] leading-snug font-extrabold text-[#ffe9c7] sm:text-base', className)}>
      {children}
    </p>
  );
}

export function SubHint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-center text-xs leading-relaxed font-semibold text-muted-foreground', className)}>
      {children}
    </p>
  );
}

export function ProgressDots({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex items-center justify-center gap-1.5" aria-label={`Tiến độ ${current}/${total}`}>
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-2.5 rounded-full transition-all',
            index < current ? 'w-6 bg-gradient-to-r from-[#ffd23f] to-[#ff7a1a]' : 'w-2.5 bg-white/15',
          )}
        />
      ))}
    </div>
  );
}

/** Split a Vietnamese word/phrase into user-visible grapheme-ish characters. */
export function visibleChars(text: string): string[] {
  return Array.from(text.normalize('NFC'));
}
