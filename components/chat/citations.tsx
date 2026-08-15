import Link from "next/link";
import { FileText } from "lucide-react";
import type { Citation } from "@/lib/api-types";

/**
 * What an answer was grounded in.
 *
 * ## Why this is not optional chrome
 *
 * The backend is explicit that retrieval returning passages does not mean they
 * were relevant, and that an answer arriving with citations does not by itself
 * prove the model used them well — there is no similarity threshold anywhere in
 * the pipeline, because the measured numbers do not support one. A correctly
 * *refused* question scored 0.6190 while a question answered correctly and in
 * full had a top hit of 0.5732. So the only party that can judge whether the
 * answer is trustworthy is the person reading it, and they can only do that if
 * the sources are in front of them. Hiding these behind a disclosure would be
 * hiding the one control the user has.
 *
 * ## What is deliberately not rendered
 *
 * **The score.** Same rule as the search results: the numbers interleave across
 * queries, so any rendering of them — a percentage, a bar, a "strong match" chip
 * — attaches a confidence the value does not carry.
 *
 * **The chunk text.** The passage is what the *model* read; the document is what
 * a person should read. Pasting the raw chunk here, breadcrumb prefix and all,
 * would fill the transcript with duplicated prose. The link goes to the document
 * instead.
 *
 * ## Markers stay as text
 *
 * The answer cites `[2]` inline and this list numbers itself `[2]` to match.
 * Those markers are *not* turned into links inside the answer, deliberately:
 * doing it means pattern-matching over model output and rewriting it, which
 * mangles any legitimate bracketed text and fails silently when the model
 * numbers something the citations don't cover.
 */
export function Citations({
  orgId,
  citations,
}: {
  orgId: string;
  citations: Citation[];
}) {
  if (citations.length === 0) return null;

  return (
    <section className="mt-3 border-t border-border pt-2.5">
      <h4 className="text-caption font-medium text-muted-foreground">
        {citations.length === 1 ? "Source" : "Sources"}
      </h4>

      <ul className="mt-1.5 space-y-1">
        {citations.map((citation) => (
          <li key={`${citation.marker}-${citation.chunkId}`}>
            <Link
              href={`/orgs/${orgId}/documents/${citation.documentId}`}
              className="group text-caption flex items-baseline gap-1.5 text-muted-foreground"
            >
              {/* The bracketed number, ranged in a fixed column so a list of
                  ten sources doesn't ripple leftwards. Mono because it is a
                  reference mark, and it is the string the answer prints. */}
              <span className="shrink-0 font-mono tabular-nums">
                [{citation.marker}]
              </span>
              <FileText
                className="size-3.5 shrink-0 translate-y-0.5"
                aria-hidden
              />
              <span className="min-w-0 truncate group-hover:text-foreground group-hover:underline">
                {/* The title as it was when the answer was generated. It may
                    have been renamed since — and the document may have been
                    deleted, in which case this link 404s. Both are properties
                    of a snapshot, and a snapshot is the right thing to keep: it
                    records what the answer was actually based on. */}
                {citation.documentTitle}
              </span>
              {citation.stale ? (
                <span className="shrink-0 text-muted-foreground">
                  · may be out of date
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
