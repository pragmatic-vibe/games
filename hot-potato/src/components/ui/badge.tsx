import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-1 text-[0.68rem] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors [&>svg]:pointer-events-none [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        default: 'border-[#ff9a4d]/45 bg-[#ff7a1a]/15 text-[#ffbe7d]',
        secondary: 'border-white/10 bg-white/8 text-[#d7d2f5]',
        outline: 'border-white/15 bg-white/5 text-[#e8e4ff]',
        destructive: 'border-red-400/40 bg-red-500/20 text-red-200',
        gold: 'border-[#ffd23f]/50 bg-[#ffd23f]/15 text-[#ffe27a]',
        ember: 'border-[#ff5722]/50 bg-[#ff5722]/20 text-[#ffb08f]',
        mint: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
        sky: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
        pink: 'border-pink-400/40 bg-pink-500/15 text-pink-200',
        violet: 'border-violet-400/40 bg-violet-500/20 text-violet-200',
        muted: 'border-transparent bg-white/5 text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'span';
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
