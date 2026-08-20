"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Pencil } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { relativeTime } from "@/lib/format-time";
import { useDocumentEditor } from "@/lib/hooks/use-document-editor";
import { useDocument } from "@/lib/hooks/use-documents";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useOrgMembership } from "@/lib/hooks/use-org-membership";
import { canMutateDocument } from "@/lib/document-permissions";
import { documentReadErrorMessage } from "@/lib/document-errors";
import { cn } from "@/lib/utils";
import type { Document } from "@/lib/api-types";
import { ConflictNotice } from "./conflict-notice";
import { Markdown } from "./markdown";

/**
 * The create and edit screens. View only - `useDocumentEditor` holds everything.
 *
 * One component for both because they differ only in their heading, their button
 * label, and whether a conflict is possible. Everything genuinely hard here -
 * dirty tracking, draft persistence, the conflict flow - is shared.
 *
 * Save and Cancel live in the pinned command bar rather than at the bottom of
 * the form. On a 100,000-character document a footer button is a very long way
 * from the text, and this form puts commands at the top of the surface they act
 * on.
 */
export function DocumentEditorScreen({
  orgId,
  document,
}: {
  orgId: string;
  /** Absent when creating. */
  document?: Document;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [confirmingLeave, setConfirmingLeave] = useState(false);

  const model = useDocumentEditor({
    orgId,
    document,
    onSaved: (saved) => router.replace(`/orgs/${orgId}/documents/${saved.id}`),
  });

  const editing = document !== undefined;
  const cancelHref = editing
    ? `/orgs/${orgId}/documents/${document.id}`
    : `/orgs/${orgId}/documents`;

  const leave = () => router.push(cancelHref);
  const formId = "document-editor-form";

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-card">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3">
        <Button type="submit" form={formId} size="sm" loading={model.saving}>
          {editing ? "Save" : "Create"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => (model.dirty ? setConfirmingLeave(true) : leave())}
        >
          Cancel
        </Button>

        {model.dirty ? (
          <span className="ml-auto text-caption text-muted-foreground">
            Unsaved changes
          </span>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="w-full max-w-3xl px-8 py-5">
          <div className="space-y-4">
            {model.recoverableDraft ? (
              <DraftNotice
                savedAt={model.recoverableDraft.savedAt}
                stale={model.recoverableDraft.stale}
                onRestore={model.restoreDraft}
                onDiscard={model.discardDraft}
              />
            ) : null}

            {model.conflict ? (
              <ConflictNotice
                conflict={model.conflict}
                onDiscardMine={model.discardMine}
                onOverwrite={model.overwriteTheirs}
                busy={model.resolving || model.saving}
              />
            ) : null}

            {model.saveError ? (
              <Alert
                tone="error"
                icon={model.saveError.icon}
                title={model.saveError.title}
              >
                {model.saveError.detail}
              </Alert>
            ) : null}
          </div>

          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              model.submit();
            }}
            className="mt-4"
          >
            <Field label="Title" required error={model.fieldErrors.title}>
              {(control) => (
                <Input
                  {...control}
                  value={model.values.title}
                  onChange={(event) => model.setTitle(event.target.value)}
                  maxLength={model.titleMaxLength}
                  invalid={Boolean(model.fieldErrors.title)}
                  placeholder="Onboarding checklist"
                  autoFocus={!editing}
                />
              )}
            </Field>

            <div className="mt-5">
              <div className="flex items-end justify-between gap-3 border-b border-border">
                <Tabs tab={tab} onChange={setTab} />
                <CharacterCount
                  length={model.contentLength}
                  max={model.contentMaxLength}
                />
              </div>

              <div className="mt-4">
                {tab === "write" ? (
                  <Field label="Content" error={model.fieldErrors.content}>
                    {(control) => (
                      <Textarea
                        {...control}
                        value={model.values.content}
                        onChange={(event) => model.setContent(event.target.value)}
                        invalid={Boolean(model.fieldErrors.content)}
                        rows={18}
                        // Mono, because this is Markdown source: the alignment of
                        // a table's pipes and a list's indentation is
                        // information, and a proportional face destroys both.
                        className="min-h-96 font-mono leading-relaxed"
                        placeholder={"# Heading\n\nWrite in Markdown…"}
                      />
                    )}
                  </Field>
                ) : (
                  <div className="min-h-96 max-w-[68ch]">
                    {model.values.content.trim() === "" ? (
                      <p className="text-muted-foreground">
                        Nothing to preview yet.
                      </p>
                    ) : (
                      /* Same renderer the read screen uses, so what you see here
                         is exactly what everyone else will see - including the
                         fact that raw HTML stays inert. */
                      <Markdown>{model.values.content}</Markdown>
                    )}
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      <AlertDialog
        open={confirmingLeave}
        onOpenChange={setConfirmingLeave}
        title="Leave without saving?"
        description="Your changes to this document haven't been saved. They'll be kept in this tab for a while, but leaving now discards them from the editor."
        confirmLabel="Leave"
        confirmVariant="destructive"
        onConfirm={leave}
      />
    </div>
  );
}

/**
 * Write/Preview, as a Fluent pivot.
 *
 * Real buttons with `aria-pressed` rather than a tablist: there is one panel and
 * it swaps in place, so the tab pattern's roving focus and arrow-key handling
 * would be machinery around a two-state toggle. The active tab is marked by the
 * brand rule *and* by weight, never by colour alone.
 */
function Tabs({
  tab,
  onChange,
}: {
  tab: "write" | "preview";
  onChange: (tab: "write" | "preview") => void;
}) {
  const options = [
    { value: "write" as const, label: "Write", Icon: Pencil },
    { value: "preview" as const, label: "Preview", Icon: Eye },
  ];

  return (
    <div className="flex">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          aria-pressed={tab === value}
          className={cn(
            "-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 pb-2 transition-colors",
            tab === value
              ? "border-primary font-semibold text-foreground"
              : "border-transparent text-muted-foreground hover:border-control hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * Only appears near the ceiling.
 *
 * A counter that is always on screen turns a 100,000-character limit nobody will
 * reach into a permanent reminder of a constraint. Silent until it's relevant.
 */
function CharacterCount({ length, max }: { length: number; max: number }) {
  if (length < max * 0.9) return null;

  const over = length > max;
  return (
    <p
      className={cn(
        "pb-2 text-caption tabular-nums",
        over ? "font-semibold text-destructive" : "text-muted-foreground",
      )}
    >
      {length.toLocaleString("en")} / {max.toLocaleString("en")}
    </p>
  );
}

/**
 * Offered when a draft from an interrupted session is found.
 *
 * `stale` means the document moved on underneath the draft - restoring is still
 * allowed, but it is an overwrite rather than a resume, and saying so is the
 * difference between an informed choice and a surprise 409.
 */
function DraftNotice({
  savedAt,
  stale,
  onRestore,
  onDiscard,
}: {
  savedAt: string;
  stale: boolean;
  onRestore: () => void;
  onDiscard: () => void;
}) {
  return (
    <Alert tone="info" title="You have an unsaved draft">
      <span className="block">
        Started {savedAt ? relativeTime(savedAt) : "earlier"} in this tab and
        never saved.
        {stale
          ? " The document has changed since - restoring will replace what's there now."
          : ""}
      </span>
      <span className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" onClick={onRestore}>
          Restore draft
        </Button>
        <Button size="sm" variant="ghost" onClick={onDiscard}>
          Discard it
        </Button>
      </span>
    </Alert>
  );
}

/**
 * The edit route's entry point: load the document, then hand it to the editor.
 *
 * Separate from `DocumentEditorScreen` so that component never has to render a
 * loading state for a document it may not have - and, more importantly, so the
 * editor is only ever mounted with a real `version` in hand. Mounting it against
 * `undefined` and filling the version in later is how you get a save built from a
 * version the user never actually read.
 *
 * The 403 case is handled here rather than in the hook: `canMutateDocument` hides
 * the Edit button, so arriving here without permission means a typed URL or a
 * role that changed. The backend refuses the PATCH either way - this just says so
 * before the person writes anything.
 */
export function EditDocumentScreen({
  orgId,
  documentId,
}: {
  orgId: string;
  documentId: string;
}) {
  const { data: user } = useCurrentUser();
  const { role } = useOrgMembership(orgId);
  const query = useDocument(orgId, documentId);

  if (query.error) {
    const message = documentReadErrorMessage(query.error);
    return (
      <EditorPane>
        <Alert tone="error" icon={message.icon} title={message.title}>
          {message.detail}
        </Alert>
      </EditorPane>
    );
  }

  // `isPlaceholderData` means this is the list's summary with an empty body -
  // opening the editor on it would show a blank document and save that blankness
  // over the real content.
  if (!query.data || query.isPlaceholderData) {
    return (
      <EditorPane>
        <div className="h-8 w-1/2 animate-pulse rounded-sm bg-muted" aria-hidden />
        <div
          className="mt-6 h-96 animate-pulse rounded-md bg-muted"
          aria-hidden
        />
        <p className="sr-only" role="status">
          Loading document
        </p>
      </EditorPane>
    );
  }

  if (!canMutateDocument(user?.id, role, query.data)) {
    return (
      <EditorPane>
        <h1 className="text-title-1 wrap-anywhere text-foreground">
          {query.data.title}
        </h1>
        <Alert tone="error" title="You can't edit this document" className="mt-4">
          Only the person who wrote it, or an admin or owner, can.{" "}
          <Link
            href={`/orgs/${orgId}/documents/${documentId}`}
            className="font-semibold text-foreground underline underline-offset-2"
          >
            Read it instead
          </Link>
          .
        </Alert>
      </EditorPane>
    );
  }

  return <DocumentEditorScreen orgId={orgId} document={query.data} />;
}

/** The content pane for the editor's pre-form states. */
function EditorPane({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-card">
      <div className="w-full max-w-3xl px-8 py-6">{children}</div>
    </div>
  );
}
