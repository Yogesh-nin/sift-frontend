"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PasswordFieldProps
  extends Omit<React.ComponentProps<"input">, "type"> {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  action?: React.ReactNode;
}

/**
 * Password input with a reveal toggle.
 *
 * The visible/hidden flag is local view state, not business logic - nothing
 * outside this component can observe or act on it, which is why it lives here
 * rather than in a hook.
 *
 * Two details that are easy to get wrong:
 * - The toggle is `type="button"`. Inside a form, an untyped button submits.
 * - Its accessible name states the *action*, and `aria-pressed` carries the
 *   current state, so the control doesn't rename itself out from under a screen
 *   reader user mid-interaction.
 */
export function PasswordField({
  label,
  hint,
  error,
  required,
  action,
  className,
  ...inputProps
}: PasswordFieldProps) {
  const [revealed, setRevealed] = React.useState(false);
  const Icon = revealed ? EyeOff : Eye;

  return (
    <Field label={label} hint={hint} error={error} required={required} action={action}>
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            {...inputProps}
            type={revealed ? "text" : "password"}
            invalid={Boolean(error)}
            className={cn("pr-11", className)}
          />
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-pressed={revealed}
            aria-label={revealed ? "Hide password" : "Show password"}
            className={cn(
              "absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md",
              "text-muted-foreground transition-colors hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </Field>
  );
}
