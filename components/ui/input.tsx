import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  /** Renders the error boundary treatment. Wire `aria-invalid` via the field wrapper. */
  invalid?: boolean;
}

/**
 * Bare input. It knows nothing about labels, errors, or hints — `Field` composes
 * those around it and owns the id/aria wiring.
 */
export function Input({ className, invalid, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        // Fluent control height is 32px, not the 44px of a touch-first system.
        "h-8 w-full rounded-md border bg-card px-2.5 text-foreground",
        "transition-colors placeholder:text-muted-foreground",
        "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70",
        // `--control` rather than `--border`: the boundary is the only thing
        // marking this as a control, so it has to clear 3:1 (WCAG 1.4.11).
        invalid ? "border-destructive" : "border-control hover:border-foreground/60",
        className,
      )}
      {...props}
    />
  );
}
