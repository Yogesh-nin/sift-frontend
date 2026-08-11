import * as React from "react";
import { AlertTriangle, Info, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

const TONE_STYLES = {
  error: "border-destructive/40 bg-destructive-subtle text-foreground",
  info: "border-border bg-muted text-foreground",
} as const;

const TONE_ICON_COLORS = {
  error: "text-destructive",
  info: "text-muted-foreground",
} as const;

const TONE_ICONS = {
  error: AlertTriangle,
  info: Info,
  offline: WifiOff,
} as const;

export interface AlertProps {
  tone?: keyof typeof TONE_STYLES;
  /** Overrides the tone's default icon — used to distinguish a network failure. */
  icon?: keyof typeof TONE_ICONS;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Form-level message — the failures a single field can't own, like bad
 * credentials or an unreachable server.
 *
 * Not a live region: the callers here render it after a submit and move focus to
 * it, which announces it once. A live region *and* a focus move would announce
 * twice. Tone is never the only signal — each tone carries its own icon and the
 * text says what happened.
 */
export function Alert({
  tone = "error",
  icon,
  title,
  children,
  className,
  ...props
}: AlertProps & React.ComponentProps<"div">) {
  const Icon = TONE_ICONS[icon ?? tone];

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-md border px-3.5 py-3 text-sm",
        TONE_STYLES[tone],
        // Focusable so the submit handler can move focus here without adding it
        // to the natural tab order.
        "focus-visible:outline-2",
        className,
      )}
      tabIndex={-1}
      {...props}
    >
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", TONE_ICON_COLORS[tone])}
        aria-hidden
      />
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-medium">{title}</p> : null}
        <p className="text-muted-foreground [overflow-wrap:anywhere]">{children}</p>
      </div>
    </div>
  );
}
