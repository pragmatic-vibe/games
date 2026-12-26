'use client';

import type { ReactNode } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface HintProps {
  content: ReactNode;
  children: ReactNode;
  className?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

/** Tooltip trigger wrapper that works for disabled buttons too (span wrapper). */
export function Hint({ content, children, className, side = 'top' }: HintProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={className ?? 'inline-flex'} tabIndex={0}>
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side={side}>{content}</TooltipContent>
    </Tooltip>
  );
}
