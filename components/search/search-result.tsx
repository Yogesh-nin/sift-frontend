import Link from "next/link";
import { FileText } from "lucide-react";
import { splitHeadingPath } from "@/lib/chunk-snippet";
import type { SearchHit } from "@/lib/api-types";

/**
 * One hit: which document it came from, where in it, and the matching passage.
 *
 * **No score, no percentage, no relevance bar.** The API returns a cosine
 * similarity and the backend's own measurements are the reason it stays there:
 * unrelated text scores about 0.54 and a real match about 0.67, and across
 * queries the numbers interleave — a *correct* top hit measured 0.5738 while a
 * *wrong* second-place hit in another query measured 0.5772. Rendering that as
 * "57% match" would attach a confidence to a number that carries none, and users
 * would reasonably act on it. The ordering is the signal, so the ordering is what
 * this shows.
 *
 * The snippet is the exact text that was embedded, which is why it is worth
 * showing verbatim: it is the passage the match was actually made against, not a
 * summary or a re-derived preview. It is rendered as **plain text** — it is
 * markdown written by another member and unsanitized, and search results are not
 * the place to start interpreting it. `whitespace-pre-wrap` keeps its shape.
 */
export function SearchResult({
  orgId,
  hit,
}: {
  orgId: string;
  hit: SearchHit;
}) {
  const { headingPath, text } = splitHeadingPath(hit.content);

  return (
    <li className="border-b border-border last:border-b-0">
      <article className="px-1 py-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={`/orgs/${orgId}/documents/${hit.document.id}`}
            className="text-body-strong inline-flex min-w-0 items-center gap-1.5 text-foreground hover:underline"
          >
            <FileText
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="truncate">{hit.document.title}</span>
          </Link>

          {hit.document.stale ? (
            /*
             * The document has been edited since it was indexed, so the passage
             * below is the *previous* wording. Worth one short chip rather than a
             * paragraph: it resolves itself within seconds in normal operation,
             * and the useful action — open the document — is already the primary
             * link beside it.
             */
            <span className="text-caption shrink-0 rounded-full border border-border bg-muted px-2 py-0.5 text-muted-foreground">
              May be out of date
            </span>
          ) : null}
        </div>

        {headingPath ? (
          <p className="text-caption mt-1 truncate text-muted-foreground">
            {headingPath}
          </p>
        ) : null}

        <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-muted-foreground">
          {text}
        </p>
      </article>
    </li>
  );
}
