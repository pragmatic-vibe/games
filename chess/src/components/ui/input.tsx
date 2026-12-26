import * as React from 'react';

import { cn } from '@/core/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-11 w-full min-w-0 rounded-xl border border-[#d8cfbd] bg-white/80 px-3.5 py-2 text-sm font-semibold text-foreground shadow-[inset_0_1px_2px_rgba(60,48,28,0.06)] transition-[color,box-shadow,border-color] outline-none placeholder:font-medium placeholder:text-muted-foreground/70 focus-visible:border-primary/70 focus-visible:ring-3 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/15',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
