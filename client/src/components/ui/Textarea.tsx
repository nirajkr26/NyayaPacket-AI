import * as React from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "../../lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
  hint?: string;
  label?: string;
  showCount?: boolean;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      className,
      containerClassName,
      error,
      hint,
      label,
      showCount = false,
      id,
      required,
      disabled,
      maxLength,
      value,
      defaultValue,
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

    const currentLength =
      typeof value === "string"
        ? value.length
        : typeof defaultValue === "string"
          ? defaultValue.length
          : undefined;

    return (
      <div className={cn("w-full space-y-1.5", containerClassName)}>
        {(label || (showCount && maxLength !== undefined)) && (
          <div className="flex items-center justify-between gap-2">
            {label ? (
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
            ) : (
              <span />
            )}
            {showCount && maxLength !== undefined && currentLength !== undefined && (
              <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                {currentLength}/{maxLength}
              </span>
            )}
          </div>
        )}
        <textarea
          id={inputId}
          ref={ref}
          disabled={disabled}
          required={required}
          maxLength={maxLength}
          value={value}
          defaultValue={defaultValue}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={describedBy}
          className={cn(
            "flex min-h-[92px] w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm leading-relaxed text-foreground shadow-2xs transition-all duration-150",
            "placeholder:text-muted-foreground/65",
            "hover:border-foreground/30",
            "focus-visible:outline-none focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20",
            "read-only:bg-muted/50 read-only:text-muted-foreground read-only:hover:border-input read-only:cursor-default",
            "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted/40 disabled:hover:border-input",
            error &&
              "border-destructive/80 hover:border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20",
            className
          )}
          {...props}
        />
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
Textarea.displayName = "Textarea";
