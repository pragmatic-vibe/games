import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-extrabold transition-all duration-150 outline-none select-none disabled:pointer-events-none disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'border border-[#1f7a3d] bg-primary text-primary-foreground shadow-sticker-green hover:-translate-y-0.5 hover:bg-[#2f9b50] hover:brightness-105 active:translate-y-[3px] active:shadow-none',
        accent:
          'border border-[#c45d19] bg-accent text-accent-foreground shadow-sticker-orange hover:-translate-y-0.5 hover:brightness-105 active:translate-y-[3px] active:shadow-none',
        secondary:
          'border border-[#e3c691] bg-secondary text-secondary-foreground shadow-[0_3px_0_0_#dcb97a] hover:-translate-y-0.5 hover:bg-[#ffe2a2] active:translate-y-[2px] active:shadow-none',
        outline:
          'border-2 border-[#e3c691] bg-white/85 text-brand-brown shadow-[0_3px_0_0_#ecd9b8] hover:-translate-y-0.5 hover:border-[#cfae74] hover:bg-white active:translate-y-[2px] active:shadow-none',
        ghost: 'text-brand-brown hover:bg-[#f5e9d2] active:bg-[#efdfc3]',
        destructive:
          'bg-destructive text-white shadow-[0_4px_0_0_#a32c31] hover:-translate-y-0.5 hover:bg-destructive/92 active:translate-y-[2px] active:shadow-none',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2 has-[>svg]:px-3',
        sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs has-[>svg]:px-2.5',
        lg: 'h-12 rounded-2xl px-6 text-base has-[>svg]:px-5',
        xl: 'h-14 rounded-2xl px-7 text-base sm:text-lg has-[>svg]:px-6',
        icon: 'size-10',
        'icon-sm': 'size-8 rounded-lg',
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
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
