import * as React from "react";
import { useEffect, useId, useRef } from "react";
import { cn } from "../../lib/utils";
import { X } from "lucide-react";

interface DialogContextValue {
  onClose: () => void;
  titleId: string;
  descriptionId: string;
}

const DialogContext = React.createContext<DialogContextValue | undefined>(undefined);

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closeOnBackdropClick?: boolean;
  children: React.ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  closeOnBackdropClick = true,
  children,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChangeRef.current(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <DialogContext.Provider
      value={{
        onClose: () => onOpenChangeRef.current(false),
        titleId,
        descriptionId,
      }}
    >
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[3px] transition-opacity animate-in fade-in duration-150"
          onClick={() => {
            if (closeOnBackdropClick) onOpenChange(false);
          }}
        />
        <div className="pointer-events-none relative z-50 flex w-full justify-center">
          {children}
        </div>
      </div>
    </DialogContext.Provider>
  );
}

const dialogSizeClasses = {
  sm: "max-w-md",
  default: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  full: "max-w-[92vw]",
};

export interface DialogContentProps extends React.HTMLAttributes<HTMLDivElement> {
  onClose?: () => void;
  size?: keyof typeof dialogSizeClasses;
  showCloseButton?: boolean;
}

export const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(
  ({ className, children, onClose, size = "default", showCloseButton, ...props }, ref) => {
    const context = React.useContext(DialogContext);
    const handleClose = onClose ?? context?.onClose;
    const shouldShowClose = showCloseButton ?? Boolean(onClose);

    return (
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={context?.titleId}
        aria-describedby={context?.descriptionId}
        className={cn(
          "pointer-events-auto relative w-full rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-2xl",
          "dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] max-h-[90vh] overflow-y-auto",
          "animate-in zoom-in-95 fade-in duration-150",
          dialogSizeClasses[size],
          className
        )}
        {...props}
      >
        {shouldShowClose && handleClose && (
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {children}
      </div>
    );
  }
);
DialogContent.displayName = "DialogContent";

export function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col space-y-1.5 text-left mb-4 pr-7", className)}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  id,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  const context = React.useContext(DialogContext);
  return (
    <h2
      id={id ?? context?.titleId}
      className={cn(
        "font-heading text-lg font-bold tracking-tight text-foreground",
        className
      )}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  id,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  const context = React.useContext(DialogContext);
  return (
    <p
      id={id ?? context?.descriptionId}
      className={cn("text-xs text-muted-foreground leading-relaxed", className)}
      {...props}
    />
  );
}

export function DialogFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-4 border-t border-border/70",
        className
      )}
      {...props}
    />
  );
}
