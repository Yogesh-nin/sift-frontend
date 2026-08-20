"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useDocumentsScreen } from "@/lib/hooks/use-documents-screen";
import { SEARCH_MAX_LENGTH } from "@/lib/validation/documents";
import { cn } from "@/lib/utils";
import type { DocumentSort } from "@/lib/api-types";
import { DocumentRow } from "./document-row";

/**
 * The standing list of documents, beside the content rather than before it.
 *
 * **This pane is the reason the route has a layout.** In the previous design,
 * opening a document replaced the list, so choosing between two candidates meant
 * navigating back and forth. Here the list persists across `/documents` and
 * `/documents/[id]`, the open document is marked in it, and moving between
 * documents is one click with no loss of place or scroll position.
 *
 * It reads the open document's id from the route rather than taking it as a
 * prop, because it is rendered by a layout that has no access to the child
 * route's params. `useParams` returns `undefined` for `documentId` on the index
 * route, which is exactly the "nothing selected" case.
 *
 * On phones there is no room for two panes, so this one becomes the whole screen
 * at `/documents` and is hidden once a document is open - the standard collapse
 * for this form, and the reason `hidden` is keyed on selection rather than on a
 * breakpoint alone.
 */
export function DocumentListPane({ orgId }: { orgId: string }) {
  const model = useDocumentsScreen(orgId);
  const params = useParams<{ documentId?: string }>();
  const selectedId = params?.documentId;

  return (
    <div
      className={cn(
        // The root font-size is 14px, so a Tailwind spacing unit is 3.5px here,
        // not 4px - `w-80` is 280px, not 320px. The pane holds a title, a
        // byline and a status badge on one row, so it gets a real workspace
        // width (322px at `lg`, the width Teams gives its own list) rather than
        // the narrowest one the content survives.
        "flex w-full min-w-0 shrink-0 flex-col border-border bg-surface-2 md:w-80 md:border-r lg:w-92",
        // A document is open: on a phone the content pane owns the screen.
        selectedId ? "hidden md:flex" : "flex",
      )}
    >
      <div className="shrink-0 border-b border-border px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-title-2 truncate text-foreground">Documents</h2>
          <Button size="sm" asChild>
            <Link href={`/orgs/${orgId}/documents/new`}>
              <Plus className="size-4" aria-hidden />
              New
            </Link>
          </Button>
        </div>

        <div className="mt-3 flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={model.search}
              onChange={(event) => model.setSearch(event.target.value)}
              // The backend rejects anything longer with a 400 whose copy is about
              // a malformed link - not what happened if you pasted a paragraph.
              maxLength={SEARCH_MAX_LENGTH}
              placeholder="Search titles"
              aria-label="Search documents by title"
              className="h-9 pl-9"
            />
          </div>

          <Select
            value={model.sort}
            onChange={(event) => model.setSort(event.target.value as DocumentSort)}
            aria-label="Sort documents"
            className="h-9 w-auto shrink-0"
          >
            <option value="created">Newest</option>
            <option value="updated">Recent</option>
          </Select>
        </div>
      </div>

      {/*
        The results are the answer to what was typed above, and a sighted user
        sees the list change. This is the same fact for anyone who cannot - it
        covers the debounce window too, not just the settled count.
      */}
      <p aria-live="polite" className="sr-only">
        {model.loading
          ? "Loading documents"
          : model.searching
            ? "Searching"
            : model.filtered
              ? `${model.documents.length} document${model.documents.length === 1 ? "" : "s"} matching ${model.search.trim()}`
              : ""}
      </p>

      {/*
        The quota warning lives in this pane rather than in the content area
        because this is where "New" is. The failure it prevents is a 402 on save
        - i.e. after someone has already written the document - so it has to be
        visible at the moment they decide to start one.
      */}
      {model.quotaWarning ? (
        <div
          className={cn(
            "shrink-0 border-b px-4 py-3",
            model.atQuota
              ? "border-destructive/40 bg-destructive-subtle"
              : "border-border bg-muted",
          )}
        >
          <p className="text-body-strong text-foreground">
            {model.atQuota
              ? "This organization is full"
              : "Approaching the document limit"}
          </p>
          <p className="mt-0.5 text-caption leading-relaxed text-muted-foreground">
            {model.quotaWarning.count.toLocaleString("en")} of{" "}
            {model.quotaWarning.limit.toLocaleString("en")} documents used.{" "}
            {model.atQuota
              ? "Delete something before writing anything new - a new document will be refused on save."
              : "Deleting documents you no longer need will free up room."}
          </p>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {model.loadError ? (
          <div className="px-3 py-6">
            <p className="text-body-strong text-foreground">
              {model.loadError.title}
            </p>
            <p className="mt-1 text-caption text-muted-foreground">
              {model.loadError.detail}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={model.refetch}
            >
              Try again
            </Button>
          </div>
        ) : model.loading ? (
          <LoadingRows />
        ) : model.documents.length === 0 ? (
          <EmptyState
            orgId={orgId}
            filtered={model.filtered}
            search={model.search}
          />
        ) : (
          <>
            {/* Rows are separated rather than stacked flush: a continuous
                stripe of text is what makes a list of this density read as a
                wall instead of as items. */}
            <ul className="space-y-0.5">
              {model.documents.map((document) => (
                <DocumentRow
                  key={document.id}
                  orgId={orgId}
                  document={document}
                  selected={document.id === selectedId}
                  onPrefetch={model.prefetch}
                />
              ))}
            </ul>
            <LoadMore
              hasMore={model.hasMore}
              loading={model.loadingMore}
              onLoadMore={model.loadMore}
              shown={model.documents.length}
            />
          </>
        )}
      </div>
    </div>
  );
}

/** Skeletons mirroring the real row's two-line geometry, so nothing jumps. */
function LoadingRows() {
  return (
    <ul aria-hidden className="space-y-0.5">
      {[0, 1, 2, 3, 4].map((index) => (
        <li key={index} className="px-3 py-3">
          <div className="h-3.5 w-3/5 animate-pulse rounded-sm bg-muted" />
          <div className="mt-2 h-3 w-2/5 animate-pulse rounded-sm bg-muted" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Two different empty states, because they need two different answers.
 *
 * "This organization has no documents" is an invitation to write one. "Your
 * search matched nothing" is not - offering "New document" there would suggest
 * the search term becomes the title, and the useful move is clearing the filter
 * or, now that it exists, searching inside the documents instead.
 */
function EmptyState({
  orgId,
  filtered,
  search,
}: {
  orgId: string;
  filtered: boolean;
  search: string;
}) {
  if (filtered) {
    return (
      <div className="px-3 py-8">
        <p className="text-body-strong text-foreground">
          No document title matches &ldquo;{search.trim()}&rdquo;
        </p>
        <p className="mt-1.5 text-caption leading-relaxed text-muted-foreground">
          Only titles are searched here.{" "}
          <Link
            href={`/orgs/${orgId}/search?q=${encodeURIComponent(search.trim())}`}
            className="text-primary hover:underline"
          >
            Search inside documents
          </Link>{" "}
          to match on meaning instead.
        </p>
      </div>
    );
  }

  return (
    <div className="px-3 py-8">
      <p className="text-body-strong text-foreground">No documents yet</p>
      <p className="mt-1.5 text-caption leading-relaxed text-muted-foreground">
        Documents are written in Markdown and shared with everyone in this
        organization.
      </p>
      <Button size="sm" asChild className="mt-3">
        <Link href={`/orgs/${orgId}/documents/new`}>
          <Plus className="size-4" aria-hidden />
          Write the first one
        </Link>
      </Button>
    </div>
  );
}

/**
 * Auto-loads the next page when the sentinel scrolls into view, with a real
 * button as the actual control.
 *
 * The button is not a fallback - it is the accessible path. Infinite scroll on
 * its own is unreachable by keyboard, so the observer is the convenience and the
 * button is the contract. `loadMore` is guarded in the hook, so an observer that
 * fires twice can't spend two requests.
 */
function LoadMore({
  hasMore,
  loading,
  onLoadMore,
  shown,
}: {
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  shown: number;
}) {
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore]);

  if (!hasMore) {
    return shown > 0 ? (
      <p className="px-3 py-3 text-caption text-muted-foreground">
        {shown.toLocaleString("en")} {shown === 1 ? "document" : "documents"}
      </p>
    ) : null;
  }

  return (
    <div ref={sentinel} className="px-3 py-3">
      <Button
        size="sm"
        variant="outline"
        block
        onClick={onLoadMore}
        loading={loading}
      >
        {loading ? "Loading" : "Load more"}
      </Button>
    </div>
  );
}
