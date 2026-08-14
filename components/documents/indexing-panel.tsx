"use client";

import { useId } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useIndexingPanel } from "@/lib/hooks/use-indexing-panel";
import { cn } from "@/lib/utils";
import type { Chunk, EmbeddingStatus } from "@/lib/api-types";

/**
 * What the search index knows about this document, at the foot of the document.
 *
 * This is M3's whole user-facing surface. The pipeline behind it is invisible by
 * construction — a save queues a background job, a worker chunks the markdown and
 * embeds each piece, and nothing tells the browser any of it happened — so the
 * panel does two jobs: it reports the state honestly while it moves, and it lets
 * a reader see *exactly* what was embedded.
 *
 * **Placed after the body, not before it.** It is metadata about the document,
 * and putting a machine's opinion of a page above the page itself gets the
 * priority backwards. It is also the reason the failure state can be calm: a
 * reader who has just finished the document has direct evidence that nothing was
 * lost.
 *
 * The chunk listing is a disclosure because the response carries the full text of
 * every chunk — a maximum-length document is a couple of hundred of them. Closed,
 * this panel costs no request at all.
 *
 * View only; behaviour lives in `useIndexingPanel`.
 */
export function IndexingPanel({
  orgId,
  documentId,
  status,
  canReembed,
}: {
  orgId: string;
  documentId: string;
  status: EmbeddingStatus;
  canReembed: boolean;
}) {
  const model = useIndexingPanel(orgId, documentId, { status, canReembed });
  const headingId = useId();
  const chunksId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="mt-10 border-t border-border pt-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <h2
            id={headingId}
            className="flex items-center gap-1.5 text-body-strong text-foreground"
          >
            <StatusIcon status={model.status} />
            {model.headline}
          </h2>
          <p className="mt-1 max-w-[60ch] text-caption leading-relaxed text-muted-foreground">
            {model.detail}
          </p>
        </div>

        {/*
          Re-index and "Check again" are mutually exclusive on purpose. While
          something is in flight the useful act is waiting, and the backend agrees
          — asking to re-embed a PROCESSING document is a 409. Offering a button
          whose only outcome is that error would be an invitation to earn it.
        */}
        {model.inFlight ? (
          <Button variant="ghost" size="sm" onClick={model.refresh}>
            <RefreshCw className="size-4" aria-hidden />
            Check again
          </Button>
        ) : model.canReembed ? (
          <Button
            variant={model.status === "FAILED" ? "outline" : "ghost"}
            size="sm"
            onClick={model.reembed}
            loading={model.reembedding}
          >
            {model.status === "FAILED" ? "Try indexing again" : "Re-index"}
          </Button>
        ) : null}
      </div>

      {/*
        The status changes without anyone acting — a poll lands and the heading
        above silently becomes a different sentence. This is the only thing that
        tells a screen-reader user it moved.
      */}
      <p aria-live="polite" className="sr-only">
        {model.headline}
      </p>

      {model.reembedError ? (
        <Alert
          // "Already indexing" is not a failure — it is the answer someone wanted,
          // arriving a moment too early — so it is not dressed as one.
          tone={model.status === "PROCESSING" ? "info" : "error"}
          icon={model.reembedError.icon}
          title={model.reembedError.title}
          className="mt-3"
        >
          {model.reembedError.detail}
        </Alert>
      ) : null}

      <button
        type="button"
        onClick={model.toggle}
        aria-expanded={model.expanded}
        aria-controls={chunksId}
        className="mt-3 -ml-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-caption text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <ChevronRight
          className={cn(
            "size-3.5 transition-transform",
            model.expanded && "rotate-90",
          )}
          aria-hidden
        />
        {model.expanded ? "Hide" : "Show"} what was indexed
      </button>

      <div id={chunksId} hidden={!model.expanded}>
        {model.expanded ? <ChunkListing model={model} /> : null}
      </div>
    </section>
  );
}

function StatusIcon({ status }: { status: EmbeddingStatus }) {
  if (status === "FAILED") {
    return <AlertTriangle className="size-4 text-destructive" aria-hidden />;
  }
  if (status === "PROCESSING") {
    return (
      <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
    );
  }
  if (status === "PENDING") {
    return <Clock className="size-4 text-muted-foreground" aria-hidden />;
  }
  return <CheckCircle2 className="size-4 text-muted-foreground" aria-hidden />;
}

/**
 * The chunks themselves.
 *
 * Rendered as **text, never as markdown**, and that is deliberate twice over. The
 * point of this listing is to show the exact string that became a vector —
 * heading-path prefix, list syntax, fence markers and all — so formatting it
 * would hide the very thing being inspected. It also keeps this off the
 * unsanitized-markdown path that `markdown.tsx` exists to contain.
 */
function ChunkListing({
  model,
}: {
  model: ReturnType<typeof useIndexingPanel>;
}) {
  if (model.chunksError) {
    return (
      <Alert
        tone="error"
        icon={model.chunksError.icon}
        title={model.chunksError.title}
        className="mt-3"
      >
        {model.chunksError.detail}
      </Alert>
    );
  }

  if (model.chunksLoading) {
    return (
      <div className="mt-3 space-y-2" aria-hidden>
        <div className="h-3 w-1/3 animate-pulse rounded-sm bg-muted" />
        <div className="h-20 w-full animate-pulse rounded-md bg-muted" />
        <div className="h-20 w-full animate-pulse rounded-md bg-muted" />
      </div>
    );
  }

  const chunks = model.chunks;
  if (!chunks) return null;

  if (chunks.chunkCount === 0) {
    return (
      <p className="mt-3 text-caption leading-relaxed text-muted-foreground">
        {model.inFlight
          ? "Nothing has been indexed yet — this fills in once the job finishes."
          : "This document produced no sections, which happens when it has a title and no content worth embedding."}
      </p>
    );
  }

  return (
    <div className="mt-3">
      <p className="text-caption text-muted-foreground">
        {chunks.chunkCount.toLocaleString("en")}{" "}
        {chunks.chunkCount === 1 ? "section" : "sections"} ·{" "}
        {/* "about", because the backend counts tokens locally rather than paying a
            round trip per candidate boundary to have the model count them. */}
        about {chunks.totalTokens.toLocaleString("en")} tokens
      </p>

      {chunks.stale ? (
        <p className="mt-2 rounded-md border border-border bg-muted px-3 py-2 text-caption leading-relaxed text-foreground">
          These sections describe an <strong>earlier version</strong> of this
          document. They stay in place, and stay searchable, until the new content
          finishes indexing — the old index is more useful than none.
        </p>
      ) : null}

      {/*
        Numbered, because the order is a real property: consecutive sections
        overlap slightly so a sentence at a boundary survives in one of them, and
        seeing repeated text between two neighbours only makes sense if you can
        tell they are neighbours.
      */}
      <ol className="mt-3 space-y-3">
        {chunks.data.map((chunk, index) => (
          <ChunkItem key={chunk.id} chunk={chunk} position={index + 1} />
        ))}
      </ol>
    </div>
  );
}

function ChunkItem({ chunk, position }: { chunk: Chunk; position: number }) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-2 text-caption text-muted-foreground">
        <span>Section {position}</span>
        <span>about {chunk.tokenCount.toLocaleString("en")} tokens</span>
      </div>
      {/*
        Bounded and independently scrollable. A section is ~500 tokens of prose
        and a document can have hundreds of them; unbounded, opening this would
        turn a page you had just finished reading into one several times longer
        than the document itself.
      */}
      <pre className="mt-1 max-h-56 overflow-auto rounded-md border border-border bg-surface-2 px-3 py-2 font-sans text-caption leading-relaxed whitespace-pre-wrap text-foreground">
        {chunk.content}
      </pre>
    </li>
  );
}
