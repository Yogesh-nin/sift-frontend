"use client";

import * as React from "react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Menu primitives over Radix - focus trapping, roving tabindex, type-ahead, and
 * `aria-expanded` on the trigger, none of which are worth rewriting.
 *
 * A *menu*, not a listbox: used for the org switcher and the account menu, where
 * every item is an action or a navigation. Anything that is really a form control
 * choosing a value should be a `<select>` or radio group instead.
 */

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

export function DropdownMenuContent({
  className,
  align = "start",
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-56 overflow-hidden rounded-lg border border-border bg-card p-1 shadow-lg",
          // Radix measures the space available and exposes it; without this a
          // long org list on a short viewport is simply clipped.
          "max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto",
          className,
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
}

export function DropdownMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item>) {
  return (
    <DropdownMenuPrimitive.Item
      className={cn(
        "flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-2 text-sm text-foreground outline-none",
        // Radix drives highlight with `data-highlighted`, which follows both the
        // pointer and the keyboard - a `:hover` rule alone would leave keyboard
        // users with no visible position in the menu.
        "data-highlighted:bg-muted",
        "data-disabled:pointer-events-none data-disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuLabel({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label>) {
  return (
    <DropdownMenuPrimitive.Label
      className={cn(
        "px-2.5 pb-1.5 pt-2 text-xs font-medium uppercase tracking-wider text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}

/**
 * The checkmark column for a menu that marks a current selection.
 *
 * Always rendered, at a fixed width, so the labels of selected and unselected
 * items line up instead of shifting sideways. `aria-hidden` because the state is
 * already carried by the item's own `aria-current`.
 */
export function DropdownMenuCheck({ checked }: { checked: boolean }) {
  return (
    <span className="flex w-4 shrink-0 justify-center" aria-hidden>
      {checked ? <Check className="size-4 text-primary" /> : null}
    </span>
  );
}
