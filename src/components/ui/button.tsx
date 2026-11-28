import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-transparent text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/20 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-stone-800 text-stone-50 hover:bg-stone-900 active:bg-stone-950 shadow-xs",
        outline:
          "bg-white text-stone-800 shadow-control hover:bg-stone-50 hover:text-stone-950 active:bg-stone-100/80",
        secondary:
          "bg-stone-900/[0.055] text-stone-800 hover:bg-stone-900/[0.085] active:bg-stone-900/[0.12]",
        destructive:
          "bg-red-600/[0.1] text-red-800 hover:bg-red-600/[0.16] active:bg-red-600/[0.22] focus-visible:ring-red-600/25",
        ghost:
          "text-stone-600 hover:bg-stone-900/[0.055] hover:text-stone-900 active:bg-stone-900/[0.085]",
      },
      size: {
        default: "h-8 px-3.5 py-1.5",
        sm: "h-7 rounded-[6px] px-2.5 text-xs",
        xs: "h-7 rounded-[6px] px-2 text-xs",
        icon: "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
