import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";
import { Loader2 } from "lucide-react";

export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center whitespace-nowrap font-semibold tracking-[-0.01em]",
    "transition-all duration-150 ease-out select-none cursor-pointer",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",
    "active:scale-[0.985] active:translate-y-[0.5px]",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 hover:shadow",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 hover:shadow",
        "destructive-outline":
          "border border-destructive/30 bg-card text-destructive shadow-2xs hover:bg-destructive/10 hover:border-destructive/50 dark:border-destructive/40 dark:hover:bg-destructive/15",
        outline:
          "border border-border bg-card text-foreground shadow-2xs hover:bg-muted/60 hover:border-foreground/25 dark:hover:bg-muted/40",
        secondary:
          "bg-secondary text-secondary-foreground border border-transparent hover:bg-secondary/80 hover:border-border/60",
        ghost:
          "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline font-medium",
        accent:
          "bg-accent text-accent-foreground shadow-sm hover:brightness-105 hover:shadow",
        emerald:
          "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500",
      },
      size: {
        xs: "h-7 rounded-md px-2.5 text-xs gap-1.5",
        sm: "h-8 rounded-lg px-3 text-xs gap-1.5",
        default: "h-10 rounded-lg px-4 py-2 text-sm gap-2",
        lg: "h-11 rounded-xl px-6 text-sm gap-2",
        "icon-sm": "h-8 w-8 rounded-lg p-0",
        icon: "h-9 w-9 rounded-lg p-0",
        "icon-lg": "h-10 w-10 rounded-xl p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const isIconOnly = size === "icon" || size === "icon-sm" || size === "icon-lg";
    const spinnerSize =
      size === "xs" || size === "sm" || size === "icon-sm" ? "h-3.5 w-3.5" : "h-4 w-4";

    return (
      <button
        className={cn(
          variant === "link" ? "h-auto px-0 py-0 active:scale-100 active:translate-y-0" : "",
          buttonVariants({ variant, size, className })
        )}
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        data-loading={isLoading ? "true" : undefined}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className={cn(spinnerSize, "animate-spin shrink-0")} aria-hidden="true" />
            {!isIconOnly && (loadingText ?? children)}
          </>
        ) : (
          <>
            {leftIcon}
            {children}
            {rightIcon}
          </>
        )}
      </button>
    );
  }
);
Button.displayName = "Button";
