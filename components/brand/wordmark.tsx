import { cn } from "@/lib/utils";

export const PRODUCT_NAME = "Sift";

/**
 * The mark: Direction A, "Convergence" - scattered sources resolve into one
 * line ending in a filled dot. Selected 2026-08-16; see BRAND.md for why, and
 * `public/logos/glyph.svg` for the same drawing as a standalone master.
 *
 * `currentColor` is a contract, not a convenience. One asset has to render
 * white on the light-mode teal rail (#005165) and near-white on the dark-mode
 * neutral rail (#1C1C1C); the moment a color is hardcoded here, that becomes
 * two assets and a theme check. The colored exports in `public/logos/` are
 * proofs for handoff - never import one into the app.
 *
 * The browser-tab icon is a separate file (`app/icon.svg`) and *does* hardcode
 * its colors, because a favicon renders outside the document with no color to
 * inherit. It also carries a small-size optical adjustment. Keep the two in
 * sync by shape; they intentionally differ in weight and opacity.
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
    <span className={cn("inline-flex items-center gap-2", className)}>
      <BrandGlyph className="size-5" />
      <span className="text-title-3">{PRODUCT_NAME}</span>
    </span>
  );
}
