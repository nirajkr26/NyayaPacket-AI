import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

export const badgeVariants = cva(
  [
    "inline-flex items-center gap-1.5 rounded-md border font-semibold tracking-tight",
    "whitespace-nowrap tabular-nums transition-colors select-none",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:h-3 [&_svg]:w-3",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow-2xs",
        secondary:
          "border-border/80 bg-secondary text-secondary-foreground",
        destructive:
          "border-red-500/25 bg-red-500/10 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300",
        outline:
          "border-border bg-card text-foreground",
        success:
          "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
        warning:
          "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
        accent:
          "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
        info:
          "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
        neutral:
          "border-border/60 bg-muted text-muted-foreground",
      },
      size: {
        sm: "px-1.5 py-0.5 text-[10px] leading-tight",
        default: "px-2 py-0.5 text-[11px] leading-4",
        lg: "px-2.5 py-1 text-xs leading-4 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

const dotColorMap: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-primary-foreground",
  secondary: "bg-foreground/60",
  destructive: "bg-red-500 dark:bg-red-400",
  outline: "bg-foreground/60",
  success: "bg-emerald-500 dark:bg-emerald-400",
  warning: "bg-amber-500 dark:bg-amber-400",
  accent: "bg-blue-500 dark:bg-blue-400",
  info: "bg-sky-500 dark:bg-sky-400",
  neutral: "bg-muted-foreground",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
  dotPulse?: boolean;
}

export function Badge({
  className,
  variant = "default",
  size,
  dot = false,
  dotPulse = false,
  children,
  ...props
}: BadgeProps) {
  const resolvedVariant = variant ?? "default";
  return (
    <span className={cn(badgeVariants({ variant: resolvedVariant, size }), className)} {...props}>
      {dot && (
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          {dotPulse && (
            <span
              className={cn(
                "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                dotColorMap[resolvedVariant]
              )}
            />
          )}
          <span
            className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", dotColorMap[resolvedVariant])}
          />
        </span>
      )}
      {children}
    </span>
  );
}
