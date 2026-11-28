import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

export const cardVariants = cva(
  "rounded-xl border text-card-foreground transition-all duration-150",
  {
    variants: {
      variant: {
        default:
          "border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)]",
        interactive:
          "border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-foreground/25 hover:shadow-md dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)] dark:hover:border-foreground/20 cursor-pointer",
        elevated:
          "border-border/80 bg-card shadow-md dark:shadow-[0_6px_20px_rgba(0,0,0,0.45)]",
        muted:
          "border-border/70 bg-muted/45 shadow-none",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  selected?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, selected = false, ...props }, ref) => (
    <div
      ref={ref}
      data-selected={selected ? "true" : undefined}
      className={cn(
        cardVariants({ variant }),
        selected && "border-accent ring-2 ring-accent/20",
        className
      )}
      {...props}
    />
  )
);
Card.displayName = "Card";

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
  action?: React.ReactNode;
}

export const CardHeader = React.forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ className, bordered = false, action, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex flex-col space-y-1.5 p-5 sm:p-6",
        bordered && "border-b border-border/70 pb-4 sm:pb-5 mb-4 sm:mb-5",
        action && "sm:flex-row sm:items-start sm:justify-between sm:space-y-0 sm:gap-4",
        className
      )}
      {...props}
    >
      {action ? (
        <>
          <div className="space-y-1.5 min-w-0">{children}</div>
          <div className="shrink-0">{action}</div>
        </>
      ) : (
        children
      )}
    </div>
  )
);
CardHeader.displayName = "CardHeader";

export const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "font-heading text-base font-bold leading-snug tracking-tight text-foreground",
      className
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-xs text-muted-foreground leading-relaxed", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-5 sm:p-6 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

export const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6 pt-4 border-t border-border/70",
      className
    )}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";
