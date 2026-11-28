import * as React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  hint?: string;
  label?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  inputSize?: "sm" | "default" | "lg";
  containerClassName?: string;
}

const sizeClasses: Record<NonNullable<InputProps["inputSize"]>, string> = {
  sm: "h-8 text-xs rounded-md px-2.5",
  default: "h-10 text-sm rounded-lg px-3",
  lg: "h-11 text-sm rounded-xl px-3.5",
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      containerClassName,
      type,
      error,
      hint,
      label,
      leftIcon,
      rightIcon,
      rightElement,
      inputSize = "default",
      id,
      required,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const describedBy =
      [error ? errorId : null, hint && !error ? hintId : null, props["aria-describedby"]]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
      <div className={cn("w-full space-y-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="flex items-center gap-1 text-xs font-semibold tracking-tight text-foreground"
          >
            <span>{label}</span>
            {required && (
              <span className="text-destructive" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span
              className="pointer-events-none absolute left-3 flex items-center justify-center text-muted-foreground [&_svg]:h-4 [&_svg]:w-4"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          <input
            id={inputId}
            type={type}
            ref={ref}
            disabled={disabled}
            required={required}
            aria-invalid={error ? true : props["aria-invalid"]}
            aria-describedby={describedBy}
            className={cn(
              "flex w-full border border-input bg-card text-foreground shadow-2xs transition-all duration-150",
              "placeholder:text-muted-foreground/65",
              "hover:border-foreground/30",
              "focus-visible:outline-none focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20",
              "read-only:bg-muted/50 read-only:text-muted-foreground read-only:hover:border-input read-only:cursor-default",
              "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/40 disabled:hover:border-input",
              "file:border-0 file:bg-transparent file:text-xs file:font-semibold file:text-foreground",
              sizeClasses[inputSize],
              leftIcon && "pl-9",
              (rightIcon || rightElement) && "pr-9",
              error &&
                "border-destructive/80 hover:border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20",
              className
            )}
            {...props}
          />
          {rightElement ? (
            <div className="absolute right-2 flex items-center">{rightElement}</div>
          ) : rightIcon ? (
            <span
              className="pointer-events-none absolute right-3 flex items-center justify-center text-muted-foreground [&_svg]:h-4 [&_svg]:w-4"
              aria-hidden="true"
            >
              {rightIcon}
            </span>
          ) : null}
        </div>
        {error ? (
          <p id={errorId} role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : hint ? (
          <p id={hintId} className="text-xs text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";
