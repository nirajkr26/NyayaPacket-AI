import * as React from "react";
import { cn } from "../../lib/utils";

type TabsVariant = "pill" | "underline";

interface TabsContextValue {
  value: string;
  onValueChange: (val: string) => void;
  baseId: string;
  variant: TabsVariant;
}

const TabsContext = React.createContext<TabsContextValue | undefined>(undefined);

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  variant = "pill",
  children,
  className,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (val: string) => void;
  variant?: TabsVariant;
  children: React.ReactNode;
  className?: string;
}) {
  const [activeTab, setActiveTab] = React.useState(defaultValue || "");
  const currentTab = value !== undefined ? value : activeTab;
  const baseId = React.useId();

  const handleTabChange = React.useCallback(
    (newVal: string) => {
      if (value === undefined) {
        setActiveTab(newVal);
      }
      onValueChange?.(newVal);
    },
    [value, onValueChange]
  );

  return (
    <TabsContext.Provider value={{ value: currentTab, onValueChange: handleTabChange, baseId, variant }}>
      <div className={cn("w-full space-y-4", className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export function TabsList({
  children,
  className,
  variant: variantOverride,
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: TabsVariant;
  "aria-label"?: string;
}) {
  const context = React.useContext(TabsContext);
  const variant = variantOverride ?? context?.variant ?? "pill";
  const listRef = React.useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)') ?? []
    );
    if (tabs.length === 0) return;

    const currentIndex = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex === -1) return;

    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = tabs.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      tabs[nextIndex].focus();
      tabs[nextIndex].click();
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        variant === "underline"
          ? "flex w-full items-center gap-1 overflow-x-auto border-b border-border text-muted-foreground"
          : "inline-flex max-w-full min-h-11 items-center gap-1 overflow-x-auto rounded-xl bg-muted/75 p-1 text-muted-foreground border border-border/80",
        className
      )}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({
  value,
  children,
  disabled = false,
  icon,
  badge,
  className,
}: {
  value: string;
  children: React.ReactNode;
  disabled?: boolean;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}) {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error("TabsTrigger must be used inside Tabs");

  const isSelected = context.value === value;
  const tabId = `${context.baseId}-tab-${value}`;
  const panelId = `${context.baseId}-panel-${value}`;

  return (
    <button
      id={tabId}
      type="button"
      role="tab"
      disabled={disabled}
      aria-selected={isSelected}
      aria-controls={panelId}
      tabIndex={isSelected ? 0 : -1}
      data-state={isSelected ? "active" : "inactive"}
      onClick={() => context.onValueChange(value)}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap text-sm transition-all duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        "disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none",
        "[&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
        context.variant === "underline"
          ? cn(
              "px-3.5 py-2.5 rounded-t-lg font-medium border-b-2 -mb-px",
              isSelected
                ? "border-accent text-foreground font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
            )
          : cn(
              "rounded-lg px-3.5 py-1.5 font-medium border",
              isSelected
                ? "bg-card text-foreground border-border/70 shadow-xs font-semibold"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-background/50"
            ),
        className
      )}
    >
      {icon}
      <span>{children}</span>
      {badge !== undefined && badge !== null && (
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none",
            isSelected
              ? "bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent"
              : "bg-muted text-muted-foreground"
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

export function TabsContent({
  value,
  children,
  className,
}: {
  value: string;
  children: React.ReactNode;
  className?: string;
}) {
  const context = React.useContext(TabsContext);
  if (!context) throw new Error("TabsContent must be used inside Tabs");

  if (context.value !== value) return null;

  const tabId = `${context.baseId}-tab-${value}`;
  const panelId = `${context.baseId}-panel-${value}`;

  return (
    <div
      id={panelId}
      role="tabpanel"
      aria-labelledby={tabId}
      tabIndex={0}
      className={cn(
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-lg",
        className
      )}
    >
      {children}
    </div>
  );
}
