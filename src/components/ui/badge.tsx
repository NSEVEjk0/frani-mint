import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-border/70 bg-secondary text-secondary-foreground",
        destructive: "border-transparent bg-destructive text-destructive-foreground",
        outline: "border-border text-foreground",
        success: "border-success/25 bg-success/10 text-[hsl(152_48%_66%)]",
        warning: "border-warning/25 bg-warning/10 text-[hsl(38_78%_70%)]",
        info: "border-sky-400/25 bg-sky-400/10 text-sky-300",
        muted: "border-border/70 bg-muted text-muted-foreground",
        live: "border-ember/35 bg-[linear-gradient(120deg,rgba(184,115,106,0.28),rgba(213,193,154,0.14))] text-ember-light",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
