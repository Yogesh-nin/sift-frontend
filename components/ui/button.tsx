import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md",
    "text-sm font-medium transition-colors",
    // Disabled buttons stay in the tab order visually but are inert; the reduced
    // opacity is paired with the real `disabled` attribute, never a substitute.
    "disabled:pointer-events-none disabled:opacity-60",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ),
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/95",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-control bg-card text-foreground hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        link: "text-primary underline underline-offset-4 hover:no-underline",
      },
      size: {
        sm: "h-9 px-3",
        md: "h-11 px-4",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
      },
      block: {
        true: "w-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  /** Render as the single child element instead of a `<button>` — e.g. an anchor. */
  asChild?: boolean;
  /**
   * Swaps the leading content for a spinner and disables the button. The label
   * itself stays put so the button doesn't resize mid-submit.
   */
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  block,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const sharedProps = {
    className: cn(buttonVariants({ variant, size, block }), className),
    ...props,
  };

  // Slot merges props onto exactly one child element, so it must receive exactly
  // one — not a fragment, and not `[null, children]`. Hence the two branches
  // rather than a single `Comp` with conditional content. `asChild` is for links,
  // which neither submit nor show a pending state, so the spinner and `disabled`
  // (meaningless on an anchor) only apply to the real button.
  if (asChild) {
    return <Slot.Root {...sharedProps}>{children}</Slot.Root>;
  }

  return (
    <button
      {...sharedProps}
      disabled={disabled || loading}
      // Tells assistive tech the control is temporarily unavailable rather than
      // permanently so — `disabled` alone doesn't convey "in progress".
      aria-busy={loading || undefined}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export { buttonVariants };
