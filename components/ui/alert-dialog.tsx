"use client";

import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";
import { Button, type ButtonProps } from "./button";
import { cn } from "@/lib/utils";

/**
 * Confirmation for an action that can't be undone.
 *
 * Radix's `AlertDialog`, not `Dialog`: it traps focus, defaults focus to the
 * *cancel* button rather than the destructive one, and uses `alertdialog` role so
 * the description is announced on open. All things worth not reimplementing.
 *
 * Reserve it for genuinely irreversible actions. A confirm on something recoverable
 * (revoking one device — you just log in again) trains people to click through.
 */
export interface AlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps["variant"];
  onConfirm: () => void;
  loading?: boolean;
  /**
   * Why the confirmed action failed, shown inside the dialog.
   *
   * This exists because a dialog that stays open after a failure has to explain
   * itself *here*. The overlay covers the page, so an error rendered by the
   * calling screen is behind it — the user sees a re-enabled destructive button
   * and no reason, which reads as "nothing happened, click it again".
   */
  error?: React.ReactNode;
}

export function AlertDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "primary",
  onConfirm,
  loading = false,
  error,
}: AlertDialogProps) {
  return (
    <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialogPrimitive.Portal>
        <AlertDialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <AlertDialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2",
            "rounded-xl border border-border bg-card p-6 shadow-xl",
          )}
        >
          <AlertDialogPrimitive.Title className="text-lg font-semibold tracking-tight text-foreground">
            {title}
          </AlertDialogPrimitive.Title>
          <AlertDialogPrimitive.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {description}
          </AlertDialogPrimitive.Description>

          {error ? (
            // `alert` so it is announced the moment it appears — the dialog's own
            // description was announced on open and will not be read again.
            <div
              role="alert"
              className="mt-4 rounded-md border border-destructive/40 bg-destructive-subtle px-3 py-2.5 text-sm leading-relaxed text-foreground"
            >
              {error}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <AlertDialogPrimitive.Cancel asChild>
              <Button variant="outline" disabled={loading}>
                {cancelLabel}
              </Button>
            </AlertDialogPrimitive.Cancel>
            {/* Not wrapped in `Action`: that closes the dialog on click, which
                would tear down the loading state mid-request. The caller closes
                it when the mutation settles. */}
            <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </Button>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
