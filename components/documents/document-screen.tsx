"use client";

import Link from "next/link";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import { useDocumentScreen } from "@/lib/hooks/use-document-screen";
import type { Document } from "@/lib/api-types";
import { IndexingPanel } from "./indexing-panel";
import { Markdown } from "./markdown";

/**
 * `/orgs/[orgId]/documents/[documentId]` - reading one document, beside the list.
 *
 * The pane owns its own scrollbar and pins a command bar to its top, so the
 * document's actions stay reachable however far down you have read. That command
 * bar is this form's signature: actions belong to the *pane*, not to the page.
 *
 * View only; behaviour lives in `useDocumentScreen`.
 */
export function DocumentScreen({
  orgId,
  documentId,
}: {
  orgId: string;
  documentId: string;
}) {
  const model = useDocumentScreen(orgId, documentId);

  if (model.loadError) {
    return (
      <Pane orgId={orgId}>
        <Alert
          tone="error"
          icon={model.loadError.icon}
          title={model.loadError.title}
        >
          {model.loadError.detail}
        </Alert>
      </Pane>
    );
  }

  if (!model.document) {
    return (
      <Pane orgId={orgId}>
        <div aria-hidden>
          <div className="h-7 w-2/3 animate-pulse rounded-sm bg-muted" />
          <div className="mt-3 h-3 w-1/3 animate-pulse rounded-sm bg-muted" />
          <div className="mt-7 space-y-3">
            <div className="h-4 w-full animate-pulse rounded-sm bg-muted" />
            <div className="h-4 w-11/12 animate-pulse rounded-sm bg-muted" />
            <div className="h-4 w-4/5 animate-pulse rounded-sm bg-muted" />
          </div>
        </div>
        <p className="sr-only" role="status">
          Loading document
        </p>
      </Pane>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-card">
      {/*
        The command bar. `shrink-0` keeps it out of the scroll, so Edit and
        Delete are reachable from the bottom of a long document without
        scrolling back up.
      */}
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-border px-3">
        <Link
          href={`/orgs/${orgId}/documents`}
          className="mr-1 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All
        </Link>

        {model.canEdit ? (
          <>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/orgs/${orgId}/documents/${documentId}/edit`}>
                <Pencil className="size-4" aria-hidden />
                Edit
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={model.askToDelete}
              className="text-destructive hover:bg-destructive-subtle hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden />
              Delete
            </Button>
          </>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Left-aligned, not centred. This pane sits directly beside the list,
            and centring a 68ch measure inside it opens a dead gap between the
            list and the first word of the document. */}
        <article className="w-full max-w-[68ch] px-8 py-6">
          <h1 className="text-title-1 wrap-anywhere text-foreground">
            {model.document.title}
          </h1>
          <Byline document={model.document} />

          <div className="mt-6 border-t border-border pt-6">
            {model.bodyPending ? (
              // The header above came from the list's cached summary, which
              // carries every field except the body - so the page is already
              // readable while only this part is still in flight.
              <div className="space-y-3" aria-hidden>
                <div className="h-4 w-full animate-pulse rounded-sm bg-muted" />
                <div className="h-4 w-11/12 animate-pulse rounded-sm bg-muted" />
                <div className="h-4 w-3/4 animate-pulse rounded-sm bg-muted" />
              </div>
            ) : model.document.content.trim() === "" ? (
              <p className="text-muted-foreground">
                This document has a title and nothing else yet.
              </p>
            ) : (
              /* The one place a document body becomes DOM. See markdown.tsx -
                 this content is unsanitized text written by another member. */
              <Markdown>{model.document.content}</Markdown>
            )}
          </div>

          {/*
            Held back until the real document is in. While `bodyPending` is true
            the header above is the list's cached summary, whose `embeddingStatus`
            is as old as whenever that page was fetched - starting a poll from it,
            or worse offering "Re-index" against it, would be acting on a stale
            fact one request away from being replaced.
          */}
          {model.bodyPending ? null : (
            <IndexingPanel
              orgId={orgId}
              documentId={documentId}
              status={model.document.embeddingStatus}
              canReembed={model.canEdit}
            />
          )}
        </article>
      </div>

      <AlertDialog
        open={model.confirmingDelete}
        onOpenChange={(open) => (open ? model.askToDelete() : model.cancelDelete())}
        title="Delete this document?"
        description={
          <>
            <span className="font-semibold text-foreground">
              {model.document.title}
            </span>{" "}
            will be permanently deleted for everyone in this organization. There
            is no trash and no way to restore it.
          </>
        }
        confirmLabel="Delete permanently"
        confirmVariant="destructive"
        onConfirm={model.confirmDelete}
        loading={model.deleting}
        // Rendered *inside* the dialog on purpose. The dialog deliberately stays
        // open when the delete fails, and its overlay covers the pane - so an
        // error placed on the screen behind it would be invisible at exactly the
        // moment it matters.
        error={
          model.deleteError ? (
            <>
              <span className="font-semibold">{model.deleteError.title}.</span>{" "}
              {model.deleteError.detail}
            </>
          ) : null
        }
      />
    </div>
  );
}

/** The scrolling content pane, for the states that have no command bar. */
function Pane({
  orgId,
  children,
}: {
  orgId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-card">
      <div className="w-full max-w-[68ch] px-8 py-6">
        <Link
          href={`/orgs/${orgId}/documents`}
          className="mb-4 inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground md:hidden"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All documents
        </Link>
        {children}
      </div>
    </div>
  );
}

/**
 * Who wrote it, and who last changed it.
 *
 * Two facts only when there are two: `updatedBy` is null until the first edit,
 * so an untouched document says "Written by X" and stops, rather than repeating
 * the author as if they had edited their own document at the moment of creation.
 *
 * No indexing badge here, though the list rows carry one. On this screen the
 * `IndexingPanel` below says the same thing with room to explain it, and a badge
 * would be the second place on one page reporting one fact - the arrangement that
 * eventually shows two different answers.
 */
function Byline({ document }: { document: Document }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
      <span>
        Written by {document.createdBy.name ?? document.createdBy.email}{" "}
        <span title={absoluteTime(document.createdAt)}>
          {relativeTime(document.createdAt)}
        </span>
      </span>

      {document.updatedBy ? (
        <>
          <span aria-hidden>·</span>
          <span>
            edited by {document.updatedBy.name ?? document.updatedBy.email}{" "}
            <span title={absoluteTime(document.updatedAt)}>
              {relativeTime(document.updatedAt)}
            </span>
          </span>
        </>
      ) : null}
    </div>
  );
}
