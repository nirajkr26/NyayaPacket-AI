import * as React from "react";
import { cn } from "../../lib/utils";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "text" | "circular" | "card";
  shimmer?: boolean;
}

const variantClasses: Record<NonNullable<SkeletonProps["variant"]>, string> = {
  default: "rounded-lg",
  text: "h-4 w-full rounded-md",
  circular: "rounded-full",
  card: "rounded-xl border border-border/50",
};

export function Skeleton({
  className,
  variant = "default",
  shimmer = true,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        shimmer ? "shimmer" : "animate-pulse bg-muted",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          variant="text"
          className={idx === lines - 1 && lines > 1 ? "w-3/4" : "w-full"}
        />
      ))}
    </div>
  );
}
