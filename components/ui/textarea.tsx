import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.ComponentProps<"textarea"> {
  /** Renders the error boundary treatment. Wire `aria-invalid` via the field wrapper. */
  invalid?: boolean;
}

/**
 * Bare textarea, matching `Input`. `Field` composes label/error around it.
 *
 * A plain textarea rather than a rich editor, deliberately: documents are stored
 * as markdown, the body can be 100,000 characters, and a contenteditable or
 * CodeMirror surface at that size costs real interaction latency to solve a
 * problem a monospace textarea and a preview tab don't have. It also keeps the
 * input path free of any component that could turn markup into DOM.
 *
 * `field-sizing-content` lets it grow with what's typed where supported, with
 * `min-h` as the floor everywhere else.
 */
export function Textarea({ className, invalid, ...props }: TextareaProps) {
  return (
    <textarea
      className={cn(
        "w-full rounded-md border bg-card px-2.5 py-2 text-foreground",
        "transition-colors placeholder:text-muted-foreground",
        "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70",
        // `--control` rather than `--border`: the boundary is the only thing
        // marking this as a control, so it has to clear 3:1 (WCAG 1.4.11).
        invalid
          ? "border-destructive"
          : "border-control hover:border-foreground/60",
        className,
      )}
      {...props}
    />
  );
}
