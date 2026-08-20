"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";

/**
 * A value the user has to take somewhere else - here, an invitation link.
 *
 * The text is always visible in a read-only input, not hidden behind a copy
 * button. `navigator.clipboard` needs a secure context and can be refused by the
 * browser, and this particular string is the *only* copy of a credential that
 * will ever exist (no mailer is wired up), so a failed copy must not be a lost
 * invitation. The button is the convenience; the selectable text is the
 * guarantee.
 */
export function CopyField({
  value,
  label,
}: {
  value: string;
  /** Accessible name for the copy button - several of these can share a screen. */
  label: string;
}) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Refused, or no clipboard API. The value is on screen and selectable, so
      // there is nothing to report - saying "copy failed" would be alarming
      // about a fallback that already works.
    }
  };

  return (
    <div className="flex gap-2">
      <Input
        value={value}
        readOnly
        className="font-mono text-xs"
        onFocus={(event) => event.currentTarget.select()}
        aria-label={label}
      />
      <Button
        type="button"
        variant="outline"
        onClick={copy}
        className="shrink-0"
        aria-label={label}
      >
        {copied ? (
          <Check className="size-4 text-primary" aria-hidden />
        ) : (
          <Copy className="size-4" aria-hidden />
        )}
        {/* The label changes rather than only the icon, so the confirmation
            survives being read aloud. */}
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
