'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center font-medium transition-all duration-fast ease-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-surface',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-surface',
        outline: 'border-border bg-background hover:bg-accent hover:text-accent-foreground shadow-surface',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-surface',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
        posPrimary: 'bg-brand-indigo text-white hover:bg-brand-violetHover focus:ring-2 focus:ring-brand-violet focus:ring-offset-2 focus:ring-offset-linear-marketing',
        posGhost: 'bg-linear-surface border-linear-borderStandard shadow-linear-surface text-linear-textPrimary hover:bg-linear-surfaceElevated focus:ring-2 focus:ring-brand-violet focus:ring-offset-2 focus:ring-offset-linear-marketing',
        posDanger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-linear-marketing',
        adminPrimary: 'bg-vercel-black text-white hover:bg-gray-900 focus:ring-2 focus:ring-vercel-focusBlue focus:ring-offset-2',
        adminGhost: 'bg-white border-vercel-border shadow-vercel-border text-vercel-black hover:bg-gray-50 focus:ring-2 focus:ring-vercel-focusBlue focus:ring-offset-2',
        adminDanger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-2 focus:ring-red-500 focus:ring-offset-2',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3 text-sm',
        lg: 'h-11 rounded-lg px-8 text-lg',
        xl: 'h-12 rounded-lg px-10 text-xl',
        icon: 'h-10 w-10',
        posLarge: 'min-h-[48px] min-w-[48px] px-6 py-4 text-lg font-medium',
        posIcon: 'h-12 w-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }), loading && 'opacity-50 cursor-wait')}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <>
            <svg
              className="mr-2 h-4 w-4 animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span>Loading...</span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };