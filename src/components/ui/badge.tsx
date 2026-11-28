import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[5px] border border-transparent px-1.5 py-0.5 text-[11px] font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-stone-800 text-stone-50",
        secondary:
          "bg-stone-900/[0.055] text-stone-700 shadow-[inset_0_0_0_1px_oklch(0.22_0.012_75_/_0.06)]",
        outline: "bg-white text-stone-700 shadow-control",
        warning:
          "bg-amber-500/[0.1] text-amber-800 shadow-[inset_0_0_0_1px_oklch(0.65_0.15_75_/_0.22)]",
        critical:
          "bg-red-600/[0.09] text-red-800 shadow-[inset_0_0_0_1px_oklch(0.55_0.18_28_/_0.2)]",
        missing: "border-dashed border-stone-300 bg-stone-50/80 text-stone-500",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
