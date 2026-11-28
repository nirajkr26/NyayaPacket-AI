import * as React from "react";
import { cn } from "../../lib/utils";

interface TableContextValue {
  compact: boolean;
  stickyHeader: boolean;
}

const TableContext = React.createContext<TableContextValue>({
  compact: false,
  stickyHeader: false,
});

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  compact?: boolean;
  stickyHeader?: boolean;
  containerClassName?: string;
}

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, compact = false, stickyHeader = false, containerClassName, ...props }, ref) => (
    <TableContext.Provider value={{ compact, stickyHeader }}>
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none",
          containerClassName
        )}
      >
        <div className="w-full overflow-x-auto">
          <table
            ref={ref}
            className={cn("w-full caption-bottom text-sm border-collapse", className)}
            {...props}
          />
        </div>
      </div>
    </TableContext.Provider>
  )
);
Table.displayName = "Table";

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => {
  const { stickyHeader } = React.useContext(TableContext);
  return (
    <thead
      ref={ref}
      className={cn(
        "border-b border-border bg-muted/55 font-semibold text-muted-foreground",
        stickyHeader && "sticky top-0 z-10 bg-muted/90 backdrop-blur-sm",
        className
      )}
      {...props}
    />
  );
});
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody
    ref={ref}
    className={cn("[&_tr:last-child]:border-0 divide-y divide-border/60", className)}
    {...props}
  />
));
TableBody.displayName = "TableBody";

export const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn(
      "border-t border-border bg-muted/40 font-medium text-foreground [&>tr]:last:border-b-0",
      className
    )}
    {...props}
  />
));
TableFooter.displayName = "TableFooter";

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  clickable?: boolean;
  selected?: boolean;
}

export const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, clickable = false, selected = false, ...props }, ref) => (
    <tr
      ref={ref}
      data-state={selected ? "selected" : undefined}
      className={cn(
        "transition-colors duration-100 hover:bg-muted/40",
        clickable && "cursor-pointer hover:bg-muted/60",
        selected && "bg-accent/8 hover:bg-accent/12",
        className
      )}
      {...props}
    />
  )
);
TableRow.displayName = "TableRow";

const alignClass = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  align?: "left" | "center" | "right";
}

export const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, align = "left", ...props }, ref) => {
    const { compact } = React.useContext(TableContext);
    return (
      <th
        ref={ref}
        className={cn(
          "px-4 align-middle font-semibold text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap [&:has([role=checkbox])]:pr-0",
          compact ? "h-9 py-2" : "h-11 py-2.5",
          alignClass[align],
          className
        )}
        {...props}
      />
    );
  }
);
TableHead.displayName = "TableHead";

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  align?: "left" | "center" | "right";
  numeric?: boolean;
}

export const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, align = "left", numeric = false, ...props }, ref) => {
    const { compact } = React.useContext(TableContext);
    return (
      <td
        ref={ref}
        className={cn(
          "px-4 align-middle [&:has([role=checkbox])]:pr-0",
          compact ? "py-2.5 text-xs" : "py-3.5 text-sm",
          numeric && "tabular-nums font-mono",
          alignClass[align],
          className
        )}
        {...props}
      />
    );
  }
);
TableCell.displayName = "TableCell";

export const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption
    ref={ref}
    className={cn("py-3 text-xs text-muted-foreground", className)}
    {...props}
  />
));
TableCaption.displayName = "TableCaption";
