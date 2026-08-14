import { EMBEDDING_COPY } from "@/lib/embedding";
import type { EmbeddingStatus } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const TONE: Record<EmbeddingStatus, string> = {
  PENDING: "border-border bg-muted text-muted-foreground",
  PROCESSING: "border-border bg-muted text-muted-foreground",
  READY: "border-border bg-muted text-muted-foreground",
  FAILED: "border-destructive/40 bg-destructive-subtle text-foreground",
};

/**
 * Where a document stands relative to its search index, as a list-row badge.
 *
 * **`READY` draws nothing**, and that is the point of the component rather than
 * an omission. Once the pipeline works, "Indexed" is the state of essentially
 * every row, and a badge on every row of a healthy list is decoration that trains
 * people to stop reading badges — which is precisely when the `FAILED` one stops
 * working. So this renders only the three states that are *worth interrupting
 * for*: not indexed yet, indexing, or failed.
 *
 * The full state, `READY` included, is on the document's own page — see
 * `indexing-panel.tsx`. That panel is also why this stays badge-shaped: a row is
 * not the place to explain anything.
 *
 * Colour is never the only cue. Each state has distinct words, and the failure
 * carries a border weight the others don't.
 */
export function EmbeddingStatusBadge({ status }: { status: EmbeddingStatus }) {
  if (status === "READY") return null;

  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
        TONE[status],
      )}
    >
      {EMBEDDING_COPY[status].badge}
    </span>
  );
}
