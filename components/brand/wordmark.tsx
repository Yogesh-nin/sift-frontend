import { cn } from "@/lib/utils";

/** The product name, in one place. PRODUCT.md calls it provisional. */
export const PRODUCT_NAME = "Sift";

/**
 * An abstract mark: three inbound strokes converging on one filled node.
 *
 * It stands for many sources resolving into a single grounded answer — the actual
 * mechanism of the product. Deliberately *not* a sieve or anything else that puns
 * on the word "Sift", because PRODUCT.md records the name as provisional and warns
 * against an identity that stops working when it changes. Renaming the product is
 * a one-string edit above; the mark survives it.
 */
export function BrandGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn("size-6", className)}
      aria-hidden
    >
      <path
        d="M3 5h7M3 12h5M3 19h7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        opacity="0.45"
      />
      <path
        d="M10 5c4 0 4 7 7 7M8 12h9M10 19c4 0 4-7 7-7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="12" r="2.6" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandGlyph className="size-6 text-primary" />
      <span className="text-lg font-semibold tracking-tight text-foreground">
        {PRODUCT_NAME}
      </span>
    </span>
  );
}
