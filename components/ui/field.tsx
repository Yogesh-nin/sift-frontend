import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "./label";

/** What `Field` computes and the control must spread onto itself. */
export interface FieldControlProps {
  id: string;
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
  "aria-required": true | undefined;
}

export interface FieldProps {
  label: string;
  /** Static guidance shown under the control. Replaced by `error` when one is present. */
  hint?: string;
  error?: string;
  required?: boolean;
  /** Rendered to the right of the label — e.g. a "Forgot password?" link. */
  action?: React.ReactNode;
  className?: string;
  children: (control: FieldControlProps) => React.ReactNode;
}

/**
 * Label + control + hint/error, with all the id and aria wiring in one place.
 *
 * The render-prop exists so this works for any control, not just `Input`, without
 * `cloneElement` guessing at props. The wiring is the whole point of the component:
 *
 * - `aria-describedby` points at the hint, the error, or both, so a screen reader
 *   announces them when focus lands — not only when the eye happens to travel down.
 * - The error is a `role="alert"` live region, so it is announced when it appears
 *   after a failed submit, at which point focus is usually still on the control.
 * - The required marker is `aria-hidden` because `aria-required` already carries
 *   that fact; the asterisk would otherwise be read as literal punctuation.
 */
export function Field({
  label,
  hint,
  error,
  required,
  action,
  className,
  children,
}: FieldProps) {
  const id = React.useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="inline-flex items-baseline">
          {/* The marker sits outside <Label> deliberately. Inside, it becomes part
              of the control's accessible name ("Password*"), which a screen reader
              reads as punctuation and which breaks name-based lookups. `aria-required`
              already carries the fact; this is only its visual echo. */}
          <Label htmlFor={id}>{label}</Label>
          {required ? (
            <span className="ml-0.5 text-destructive" aria-hidden>
              *
            </span>
          ) : null}
        </span>
        {action}
      </div>

      {children({
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
        "aria-required": required || undefined,
      })}

      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}

      {/* Always mounted so the live region exists before the message arrives —
          a region that appears at the same moment as its content is unreliable. */}
      <p
        id={errorId}
        role="alert"
        className={cn(
          "text-xs font-medium text-destructive",
          error ? "" : "sr-only",
        )}
      >
        {error}
      </p>
    </div>
  );
}
