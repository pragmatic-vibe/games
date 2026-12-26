import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-1 text-[0.68rem] font-extrabold uppercase tracking-wide whitespace-nowrap transition-colors [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: 'border-[#1f7a3d] bg-primary text-primary-foreground',
        secondary: 'border-[#e3c691] bg-secondary text-secondary-foreground',
        destructive: 'border-transparent bg-destructive text-white',
        outline: 'border-[#e3c691] bg-white/75 text-brand-brown',
        sun: 'border-[#e0a21c] bg-[#ffe083] text-[#6a3e06]',
        orange: 'border-[#d86d26] bg-[#ffb37a] text-[#5c2706]',
        pink: 'border-[#e47a9b] bg-[#ffd3e1] text-[#75213f]',
        sky: 'border-[#62a9dc] bg-[#d4efff] text-[#124a72]',
        green: 'border-[#6cbb7c] bg-[#d9f5db] text-[#1e6130]',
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
  return (
    <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
