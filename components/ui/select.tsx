import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.ComponentProps<"select"> {
  /** Renders the error boundary treatment. `aria-invalid` comes from `Field`. */
  invalid?: boolean;
}

/**
 * A native `<select>`, styled to match `Input`.
 *
 * Native on purpose. A custom listbox would have to re-implement keyboard
 * navigation, type-ahead, and the platform's own picker on touch devices — for a
 * control that here chooses between two roles. The one thing native styling
 * can't do is the chevron, so that is drawn over the top with the pointer
 * events passed through.
 */
export function Select({ className, invalid, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-11 w-full appearance-none rounded-md border bg-card px-3 py-2 pr-9 text-sm text-foreground",
          "transition-colors",
          "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70",
          // `--control`, not `--border`: the boundary is the only thing marking
          // this as a control, so it has to clear 3:1 (WCAG 1.4.11).
          invalid ? "border-destructive" : "border-control hover:border-foreground/40",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </div>
  );
}
