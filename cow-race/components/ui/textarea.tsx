import * as React from 'react';

import { cn } from '@/lib/utils';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-20 w-full rounded-xl border-2 border-[#e6cfa5] bg-white/90 px-3.5 py-3 text-sm font-semibold text-brand-brown shadow-[inset_0_2px_0_rgba(226,198,148,0.35)] transition-[color,box-shadow,border-color] outline-none placeholder:font-medium placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
