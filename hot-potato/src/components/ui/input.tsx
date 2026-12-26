import * as React from 'react';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-12 w-full min-w-0 rounded-2xl border-2 border-[#323b73] bg-[#0d1230]/90 px-4 py-2 text-base font-bold text-foreground shadow-[inset_0_2px_0_rgba(0,0,0,0.35)] transition-[color,box-shadow,border-color] outline-none placeholder:font-medium placeholder:text-muted-foreground/70 focus-visible:border-[#ff9a3d] focus-visible:ring-3 focus-visible:ring-[#ff9a3d]/20 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
