"use client";

import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/app/app-shell";
import { SearchResult } from "@/components/search/search-result";
import { useSearchScreen } from "@/lib/hooks/use-search-screen";
import { SEARCH_QUERY_MAX_LENGTH } from "@/lib/search-config";

/**
 * `/orgs/[orgId]/search` - searching this organization's documents by meaning.
 *
 * Available to every member: the backend gates it on membership alone, since a
 * search only surfaces documents the caller could already open one by one.
 *
 * The screen is a form, not a live filter - see `useSearchScreen` for why a
 * debounced semantic search is both more expensive and worse. Everything else
 * here is about being honest in the four states this screen has, which are
 * genuinely four and not two: nothing searched yet, searching, nothing matched,
 * and *could not search* - that last one being a failed call to the embedding
 * model, which must never be dressed up as "no results".
 */
export function SearchScreen({ orgId }: { orgId: string }) {
  const model = useSearchScreen(orgId);

  return (
    <>
      <PageHeading title="Search">
        Finds passages by meaning rather than by exact wording - a question about
        time off will find the leave policy even if it never uses those words.
      </PageHeading>

      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          model.submit();
        }}
        className="flex gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={model.draft}
            onChange={(event) => model.setDraft(event.target.value)}
            // Over this is a 400 whose copy is about an invalid address, which is
            // not what happened if someone pasted an essay.
            maxLength={SEARCH_QUERY_MAX_LENGTH}
            placeholder="Ask a question, or describe what you're looking for"
            aria-label="Search documents"
            className="pl-9"
          />
        </div>
        <Button type="submit" loading={model.loading}>
          Search
        </Button>
      </form>

      {/*
        The outcome, for anyone who can't see the list change - and covering the
        in-flight state too, because a search takes long enough to notice: the
        query is sent to a remote model before Postgres ranks anything.

        Deliberately a *count* rather than a restatement of what is on screen.
        Duplicating the visible copy here would announce every result twice to a
        screen reader, and errors are absent entirely because the alert below
        carries `role="alert"` and announces itself.
      */}
      <p aria-live="polite" className="sr-only">
        {model.loading
          ? "Searching"
          : model.error
            ? ""
            : model.empty
              ? "No results"
              : model.hits.length > 0
                ? `${model.hits.length} result${model.hits.length === 1 ? "" : "s"}`
                : ""}
      </p>

      <div className="mt-6">
        {model.error ? (
          <>
            {/*
              `role="alert"` because nothing moves focus here. `Alert` is not a
              live region by default - its other callers render it after a submit
              and focus it, which announces it once. This one appears on its own
              after an automatic fetch, so it has to announce itself or a screen
              reader user waits for results that failed.
            */}
            <Alert
              role="alert"
              title={model.error.title}
              icon={model.error.icon}
            >
              {model.error.detail}
            </Alert>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={model.retry}
            >
              Try again
            </Button>
          </>
        ) : model.loading ? (
          <p
            className="flex items-center gap-2 py-8 text-muted-foreground"
            role="status"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Searching…
          </p>
        ) : model.idle ? (
          <Idle />
        ) : model.empty ? (
          <NoMatches orgId={orgId} query={model.query} />
        ) : (
          <>
            <p className="text-caption mb-1 text-muted-foreground">
              {model.hits.length}{" "}
              {model.hits.length === 1 ? "passage" : "passages"} for &ldquo;
              {model.query}&rdquo;, closest first
            </p>
            <ul className="border-t border-border">
              {model.hits.map((hit) => (
                <SearchResult key={hit.id} orgId={orgId} hit={hit} />
              ))}
            </ul>
            {/*
              No "load more", and no infinite scroll. The backend returns a ranked
              top-K with `nextCursor` permanently null: past the vector index's
              candidate list the ordering stops carrying information, so a second
              page would be arbitrary rows presented as though they were ranked.
              Saying where the list ends is more useful than pretending otherwise.
            */}
            <p className="text-caption py-4 text-muted-foreground">
              Search returns the closest passages rather than every match. If what
              you want isn&rsquo;t here, try describing it differently.
            </p>
          </>
        )}
      </div>
    </>
  );
}

/** Before anything has been searched. Not an empty result - a starting point. */
function Idle() {
  return (
    <div className="py-8">
      <p className="text-body-strong text-foreground">
        Search across everything written here
      </p>
      <p className="mt-1.5 max-w-[60ch] leading-relaxed text-muted-foreground">
        Type a question the way you would ask a colleague. Matching is by meaning,
        so the words you use don&rsquo;t have to be the words in the document.
      </p>
    </div>
  );
}

/**
 * A search that matched nothing.
 *
 * Points at indexing, because it is the one explanation a person cannot guess:
 * a document saved moments ago is not searchable until a background worker has
 * embedded it, and nothing on this screen would otherwise say so. The title
 * filter is offered as the fallback for the case semantic search is genuinely
 * bad at - looking for an exact string, like an error code or a surname.
 */
function NoMatches({ orgId, query }: { orgId: string; query: string }) {
  return (
    <div className="py-8">
      <p className="text-body-strong text-foreground">
        Nothing matched &ldquo;{query}&rdquo;
      </p>
      <ul className="mt-2 max-w-[60ch] list-disc space-y-1 pl-5 leading-relaxed text-muted-foreground">
        <li>Try describing the idea differently, or in more words.</li>
        <li>
          Documents saved in the last few moments may not be indexed yet - a
          document&rsquo;s own page shows where it stands.
        </li>
        <li>
          Looking for an exact word or phrase?{" "}
          <Link
            href={`/orgs/${orgId}/documents`}
            className="text-primary hover:underline"
          >
            Filter documents by title
          </Link>{" "}
          instead - this search matches meaning, not spelling.
        </li>
      </ul>
    </div>
  );
}
