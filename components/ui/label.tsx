import * as React from "react";
import { Label as LabelPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Field labels.
 *
 * Plain body text at full foreground contrast, which is Fluent's own choice: in
 * a dense form the label sits close enough to its control that size and position
 * already bind them, and dimming or shrinking it just costs legibility.
 */
export function Label({
  className,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      className={cn(
        "text-foreground select-none",
        className,
      )}
      {...props}
    />
  );
}
