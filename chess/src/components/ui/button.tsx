import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/core/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-bold transition-all duration-150 outline-none select-none disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.985] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'border border-[#244a3d] bg-primary text-primary-foreground shadow-[0_2px_0_0_#1d3b31] hover:bg-[#38705e] hover:-translate-y-px active:translate-y-0 active:shadow-none',
        accent:
          'border border-[#a86c2c] bg-accent text-accent-foreground shadow-[0_2px_0_0_#98602a] hover:brightness-105 hover:-translate-y-px active:translate-y-0 active:shadow-none',
        secondary:
          'border border-[#d8cdb8] bg-secondary text-secondary-foreground shadow-[0_2px_0_0_#cfc3ac] hover:bg-[#e4dccb] hover:-translate-y-px active:translate-y-0 active:shadow-none',
        outline:
          'border border-[#d9d0bf] bg-white/75 text-foreground shadow-[0_1px_0_0_#e3dac9] hover:border-[#bfb39c] hover:bg-white',
        ghost: 'text-muted-foreground hover:bg-[#ece6d9]/70 hover:text-foreground',
        destructive:
          'border border-[#9d352e] bg-destructive text-destructive-foreground shadow-[0_2px_0_0_#91312b] hover:brightness-105 active:translate-y-0 active:shadow-none',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2 has-[>svg]:px-3.5',
        sm: 'h-9 gap-1.5 rounded-lg px-3 text-xs has-[>svg]:px-2.5',
        lg: 'h-11 rounded-xl px-5 text-sm has-[>svg]:px-4',
        xl: 'h-13 rounded-2xl px-6 text-base has-[>svg]:px-5',
        icon: 'size-10',
        'icon-sm': 'size-9 rounded-lg',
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
