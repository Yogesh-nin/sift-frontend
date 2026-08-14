"use client";

import Link from "next/link";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import { cn } from "@/lib/utils";
import type { DocumentSummary } from "@/lib/api-types";
import { EmbeddingStatusBadge } from "./embedding-status";

/**
 * One document in the list pane.
 *
 * Two lines at Fluent's density: title, then who touched it last and when. The
 * selected row gets a tinted fill *and* a brand bar on its leading edge, because
 * a fill alone is a colour-only cue and this is the pane's only indication of
 * where you are.
 *
 * The whole row is a single `<Link>` rather than a card with a link inside it.
 * Nested interactive elements inside a link are an accessibility problem and a
 * click-target lottery, so the row has exactly one target and the edit/delete
 * actions live on the document's own page.
 *
 * `onFocus` mirrors `onMouseEnter` for prefetching: warming the cache only on
 * hover would give keyboard users the slower product.
 */
export function DocumentRow({
  orgId,
  document,
  selected = false,
  onPrefetch,
}: {
  orgId: string;
  document: DocumentSummary;
  selected?: boolean;
  onPrefetch: (documentId: string) => void;
}) {
  const prefetch = () => onPrefetch(document.id);

  // Who touched it last, and when — one line, not two, and it says which it is.
  // `updatedBy` is null until someone edits, which is why this isn't just
  // "updated by <createdBy>".
  const editor = document.updatedBy;
  const person = editor ?? document.createdBy;
  const stamp = editor ? document.updatedAt : document.createdAt;
  const verb = editor ? "Edited" : "Written";

  return (
    <li>
      <Link
        href={`/orgs/${orgId}/documents/${document.id}`}
        onMouseEnter={prefetch}
        onFocus={prefetch}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "relative block rounded-md px-2.5 py-2 transition-colors",
          selected
            ? "bg-primary-subtle"
            : "hover:bg-muted",
        )}
      >
        {selected ? (
          <span
            aria-hidden
            className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary"
          />
        ) : null}

        <span className="flex items-start justify-between gap-2">
          {/* A real heading, not a styled span: it is what lets a screen-reader
              user page through the list by heading instead of reading every
              row's metadata to find the titles. */}
          <h3
            className={cn(
              "min-w-0 truncate",
              selected ? "font-semibold text-foreground" : "text-foreground",
            )}
          >
            {document.title}
          </h3>
          <EmbeddingStatusBadge status={document.embeddingStatus} />
        </span>

        <span
          className="mt-0.5 block truncate text-caption text-muted-foreground"
          title={absoluteTime(stamp)}
        >
          {verb} by {person.name ?? person.email} · {relativeTime(stamp)}
        </span>
      </Link>
    </li>
  );
}
