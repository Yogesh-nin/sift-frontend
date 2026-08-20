import { cn } from "@/lib/utils";

/*
 * Remember the root is 14px (Fluent's density base), so a Tailwind spacing unit
 * is 3.5px and not 4 - `size-14` is 49px, not 56. These are picked as the drawn
 * result, not as the number in the class name.
 */
const SIZES = {
  sm: "size-8", // 28px - inside a panel that already has other content
  md: "size-14", // 49px - a page or region waiting on its first data
  lg: "size-20", // 70px - the whole shell is empty behind it
} as const;

/**
 * The waiting state, drawn as the mark rather than as a generic spinner.
 *
 * It is the same drawing as `BrandGlyph` - Direction A, "Convergence" - with the
 * three scattered source strokes tracing in sequence and the resolved dot
 * pulsing. Reusing the mark is the point: a `Loader2` says "something is
 * happening", this says *the product* is doing it, and it is the screen people
 * stare at longest on a cold load.
 *
 * **Every keyframe returns to the static logo's own values**, because
 * `prefers-reduced-motion` in `globals.css` collapses animations to a single
 * 0.01ms pass - so with motion reduced this renders as exactly the resting mark,
 * not as a frame frozen mid-fade.
 *
 * The label is `sr-only` on purpose. The mark carries the meaning visually; the
 * text exists so `role="status"` has something to announce.
 */
export function BrandLoader({
  label = "Loading…",
  size = "md",
  className,
}: {
  label?: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        // Centred in whatever it is given, on both axes. `flex-1` claims the
        // full height when the parent is a flex row that already fills the
        // shell (the membership gate); `min-h-[60vh]` does the same job when it
        // is dropped into an ordinary block that only sizes to its content (a
        // ContentSurface), so the mark lands mid-region either way instead of
        // clinging to the top edge.
        "flex min-h-[60vh] w-full flex-1 items-center justify-center",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={cn(SIZES[size], "text-primary")}
        aria-hidden
      >
        {/* Split out of the glyph's single `M3 5h7M3 12h5M3 19h7` path so each
            source can trace on its own beat. */}
        {["M3 5h7", "M3 12h5", "M3 19h7"].map((d, i) => (
          <path
            key={d}
            d={d}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            opacity="0.45"
            className="animate-brand-trace"
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
        <path
          d="M10 5c4 0 4 7 7 7M8 12h9M10 19c4 0 4-7 7-7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="19"
          cy="12"
          r="2.6"
          fill="currentColor"
          className="animate-brand-pulse"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </div>
  );
}
