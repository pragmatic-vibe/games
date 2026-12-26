import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-extrabold transition-all duration-150 outline-none select-none disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          'border border-[#ffb15c]/50 bg-gradient-to-b from-[#ff9a3d] to-[#ff5722] text-[#250d02] shadow-ember hover:brightness-110 active:translate-y-[2px] active:shadow-none',
        accent:
          'border border-[#ffe98a] bg-gradient-to-b from-[#ffe066] to-[#ffb81f] text-[#3a2200] shadow-gold hover:brightness-105 active:translate-y-[2px] active:shadow-none',
        secondary:
          'border border-[#4a4488] bg-[#272353] text-[#ffe9c7] shadow-plum hover:bg-[#322c63] active:translate-y-[2px] active:shadow-none',
        outline:
          'border-2 border-white/15 bg-white/5 text-foreground hover:border-white/30 hover:bg-white/10 active:bg-white/15',
        ghost: 'text-muted-foreground hover:bg-white/8 hover:text-foreground active:bg-white/12',
        destructive:
          'border border-red-300/40 bg-gradient-to-b from-[#f87171] to-[#dc2626] text-white shadow-[0_4px_0_0_#7f1d1d] hover:brightness-110 active:translate-y-[2px] active:shadow-none',
        success:
          'border border-emerald-200/40 bg-gradient-to-b from-[#4ade80] to-[#16a34a] text-emerald-950 shadow-[0_4px_0_0_#14532d] hover:brightness-105 active:translate-y-[2px] active:shadow-none',
        link: 'text-[#ffb347] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-12 px-5 py-2.5 has-[>svg]:px-4',
        sm: 'h-10 gap-1.5 rounded-xl px-3.5 text-xs has-[>svg]:px-3',
        lg: 'h-13 rounded-2xl px-6 text-base has-[>svg]:px-5',
        xl: 'h-14 rounded-2xl px-7 text-base sm:text-lg has-[>svg]:px-6',
        icon: 'size-12',
        'icon-sm': 'size-10 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
