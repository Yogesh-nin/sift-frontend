import { SHOW_EMBEDDING_STATUS } from "@/lib/documents-config";
import type { EmbeddingStatus } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const LABELS: Record<EmbeddingStatus, { text: string; className: string }> = {
  PENDING: {
    text: "Not searchable yet",
    className: "border-border bg-muted text-muted-foreground",
  },
  PROCESSING: {
    text: "Indexing",
    className: "border-border bg-muted text-muted-foreground",
  },
  READY: {
    text: "Searchable",
    className: "border-border bg-muted text-muted-foreground",
  },
  FAILED: {
    text: "Indexing failed",
    className: "border-destructive/40 bg-destructive-subtle text-foreground",
  },
};

/**
 * Where a document stands relative to semantic search.
 *
 * **Renders nothing today, on purpose.** `SHOW_EMBEDDING_STATUS` is off because
 * the backend's M3 embedding worker doesn't exist yet, so every document in the
 * product sits at `PENDING` permanently. Rendering that faithfully would put a
 * "Not searchable yet" badge on every row of a working knowledge base forever,
 * which reads as a broken product rather than an unfinished feature — the same
 * reason `components/orgs/org-nav.tsx` draws no tabs for screens that don't exist.
 *
 * Built now rather than later so that turning it on is one constant and this file
 * is already styled, tested against all four states, and placed. What still has
 * to be decided when M3 lands is how a screen *learns* about a transition: there
 * is no push channel, and polling every PENDING document is its own problem.
 *
 * `READY` is included for completeness but is arguably noise once it's the norm —
 * worth revisiting when there is real data to look at.
 */
export function EmbeddingStatusBadge({ status }: { status: EmbeddingStatus }) {
  if (!SHOW_EMBEDDING_STATUS) return null;

  const { text, className } = LABELS[status];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        className,
      )}
    >
      {text}
    </span>
  );
}
