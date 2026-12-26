import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/core/utils';

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-1 text-[0.68rem] font-bold tracking-wide whitespace-nowrap transition-colors [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: 'border-[#244a3d]/40 bg-primary text-primary-foreground',
        secondary: 'border-[#ded5c3] bg-secondary text-secondary-foreground',
        outline: 'border-[#d9d0bf] bg-white/60 text-foreground/80',
        destructive: 'border-transparent bg-destructive text-destructive-foreground',
        jade: 'border-[#b7d3c5] bg-brand-jade-soft text-[#234a3d]',
        amber: 'border-[#e6c89e] bg-brand-amber-soft text-[#7a4b1d]',
        clay: 'border-[#e6bdb5] bg-[#f8e7e3] text-[#8a3a2c]',
        muted: 'border-transparent bg-muted text-muted-foreground',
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
