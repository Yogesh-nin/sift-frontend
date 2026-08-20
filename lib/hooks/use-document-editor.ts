"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { getDocument } from "@/lib/api/documents";
import { queryKeys } from "@/lib/query-keys";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import {
  conflictInfo,
  documentCreateErrorMessage,
  documentSaveErrorMessage,
  isConflict,
  type ConflictInfo,
} from "@/lib/document-errors";
import {
  CONTENT_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  documentFormSchema,
  type DocumentFormValues,
} from "@/lib/validation/documents";
import type { Document } from "@/lib/api-types";
import {
  useCreateDocument,
  useUpdateDocument,
} from "./use-document-mutations";
import { useDocumentDraft, useWarnOnUnload } from "./use-document-draft";

/**
 * Everything the create and edit screens do. No JSX.
 *
 * One hook for both because they differ in exactly two places - which mutation
 * fires, and whether there is a `version` to send - while sharing all of the
 * parts that are actually hard: dirty tracking, draft persistence, validation,
 * and conflict resolution. Splitting them would duplicate the difficult half to
 * avoid a branch in the easy half.
 *
 * **The conflict handling is the reason this file is long, and it is deliberate.**
 * A 409 means someone else saved while this person was typing. The one thing the
 * code must not do is resolve it by itself: re-sending with the server's fresh
 * version is a single line, and it is precisely the lost update the backend's
 * compare-and-swap was built to prevent. So the 409 becomes a *question*, the
 * user's text stays exactly where it is, and every way out is something they
 * chose.
 */

export type SaveOutcome = "created" | "saved";

export interface DocumentEditorModel {
  values: DocumentFormValues;
  setTitle: (title: string) => void;
  setContent: (content: string) => void;

  /** Per-field messages, populated on submit rather than on every keystroke. */
  fieldErrors: Partial<Record<keyof DocumentFormValues, string>>;
  titleMaxLength: number;
  contentMaxLength: number;
  /** For the counter. Only worth showing as the limit approaches. */
  contentLength: number;

  dirty: boolean;
  saving: boolean;
  submit: () => void;
  /** Banner for everything except a conflict, which has its own UI. */
  saveError: AuthErrorMessage | null;

  /** Non-null while a 409 is unresolved. The editor stays fully usable. */
  conflict: ConflictInfo | null;
  /** Take the server's copy and lose this draft. Asks nothing further. */
  discardMine: () => void;
  /** Re-read the current version, then save this text over it. Deliberate. */
  overwriteTheirs: () => void;
  resolving: boolean;

  /** A draft recovered from a previous session, until accepted or dismissed. */
  recoverableDraft: { savedAt: string; stale: boolean } | null;
  restoreDraft: () => void;
  discardDraft: () => void;
}

interface Options {
  orgId: string;
  /** Absent on the create screen. */
  document?: Document;
  onSaved: (document: Document, outcome: SaveOutcome) => void;
}

const EMPTY: DocumentFormValues = { title: "", content: "" };

export function useDocumentEditor({
  orgId,
  document,
  onSaved,
}: Options): DocumentEditorModel {
  const router = useRouter();
  const queryClient = useQueryClient();
  const draft = useDocumentDraft(orgId, document?.id);

  const baseline = useMemo<DocumentFormValues>(
    () =>
      document ? { title: document.title, content: document.content } : EMPTY,
    [document],
  );

  const [values, setValues] = useState<DocumentFormValues>(baseline);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof DocumentFormValues, string>>
  >({});
  const [conflict, setConflict] = useState<ConflictInfo | null>(null);
  const [resolving, setResolving] = useState(false);
  const [recoverableDraft, setRecoverableDraft] = useState<{
    savedAt: string;
    stale: boolean;
  } | null>(null);

  const createMutation = useCreateDocument(orgId);
  const updateMutation = useUpdateDocument(orgId, document?.id ?? "");

  // Re-seed when the loaded document arrives or changes identity. Keyed on the
  // id and version rather than the object, so a re-render with an equal-but-new
  // object can't wipe what the user has typed since.
  const seededFor = useRef<string | null>(null);
  const seedKey = document ? `${document.id}:${document.version}` : "new";
  useEffect(() => {
    if (seededFor.current === seedKey) return;
    seededFor.current = seedKey;
    setValues(baseline);
    setFieldErrors({});
  }, [seedKey, baseline]);

  // Offer a recovered draft once per mount, and only if it differs from what the
  // server has - restoring a draft identical to the current document would be a
  // prompt with no meaning behind it.
  const checkedForDraft = useRef(false);
  useEffect(() => {
    if (checkedForDraft.current) return;
    // No wait-for-the-document guard is needed: `EditDocumentScreen` only mounts
    // this component once the document has loaded, so `baseline` below is always
    // the real one to compare against. On the create screen there is nothing to
    // wait for.
    checkedForDraft.current = true;

    const stored = draft.load();
    if (!stored) return;
    if (stored.title === baseline.title && stored.content === baseline.content) {
      draft.clear();
      return;
    }
    /* eslint-disable-next-line react-hooks/set-state-in-effect --
       Reading an external store (sessionStorage) once on mount and reflecting it
       into state, which is the case effects are for. It cannot be derived during
       render: sessionStorage does not exist on the server, so reading it in the
       render body either throws there or hydrates one tree and paints another -
       the same hazard `use-is-authenticated.ts` documents. Ref-guarded above so
       this runs exactly once, not on a cascade. */
    setRecoverableDraft({
      savedAt: stored.savedAt,
      // Built against an older version: the document has moved on underneath it,
      // so restoring is still possible but is an overwrite, not a resume.
      stale:
        document !== undefined &&
        stored.version !== null &&
        stored.version !== document.version,
    });
  }, [document, seedKey, baseline, draft]);

  const dirty =
    values.title !== baseline.title || values.content !== baseline.content;

  useWarnOnUnload(dirty);

  // Persist on a timer rather than on every keystroke: this is a safety net, not
  // an autosave, and writing to storage on each character is measurable on a
  // 100k-character document.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(
      () => draft.save(values, document?.version ?? null),
      800,
    );
    return () => clearTimeout(timer);
  }, [dirty, values, document?.version, draft]);

  const setTitle = useCallback((title: string) => {
    setValues((current) => ({ ...current, title }));
    setFieldErrors((errors) => ({ ...errors, title: undefined }));
  }, []);

  const setContent = useCallback((content: string) => {
    setValues((current) => ({ ...current, content }));
    setFieldErrors((errors) => ({ ...errors, content: undefined }));
  }, []);

  const validate = useCallback((): DocumentFormValues | null => {
    const result = documentFormSchema.safeParse(values);
    if (result.success) {
      setFieldErrors({});
      return result.data;
    }

    const next: Partial<Record<keyof DocumentFormValues, string>> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (field === "title" || field === "content") {
        next[field] ??= issue.message;
      }
    }
    setFieldErrors(next);
    return null;
  }, [values]);

  const finish = useCallback(
    (saved: Document, outcome: SaveOutcome) => {
      draft.clear();
      setConflict(null);
      setRecoverableDraft(null);
      onSaved(saved, outcome);
    },
    [draft, onSaved],
  );

  const submit = useCallback(() => {
    const parsed = validate();
    if (!parsed) return;

    if (!document) {
      createMutation.mutate(parsed, {
        onSuccess: (created) => finish(created, "created"),
      });
      return;
    }

    updateMutation.mutate(
      // Both fields go every time. The backend hashes content and treats an
      // identical body as no change, so sending it costs nothing and sending
      // only the changed field would mean tracking which one that was.
      { version: document.version, title: parsed.title, content: parsed.content },
      {
        onSuccess: (saved) => finish(saved, "saved"),
        onError: (error) => {
          const info = conflictInfo(error);
          // A 409 whose body we couldn't read still has to become a conflict -
          // falling through to the generic error banner would leave the user
          // with no way to resolve it except losing their work.
          if (info || isConflict(error)) {
            setConflict(info ?? { currentVersion: document.version, updatedAt: null });
          }
        },
      },
    );
  }, [validate, document, createMutation, updateMutation, finish]);

  /** Abandon this draft and go read what's actually stored. */
  const discardMine = useCallback(() => {
    if (!document) return;
    draft.clear();
    setConflict(null);
    void queryClient.invalidateQueries({
      queryKey: queryKeys.document(orgId, document.id),
    });
    router.push(`/orgs/${orgId}/documents/${document.id}`);
  }, [document, draft, queryClient, orgId, router]);

  /**
   * Keep this text and put it over theirs.
   *
   * Re-reads the document to learn the version that is actually current, then
   * saves against it. That second read is the point: it is what makes this an
   * *overwrite* the user asked for, rather than the automatic retry that would
   * make the whole compare-and-swap decorative.
   */
  const overwriteTheirs = useCallback(async () => {
    if (!document) return;
    const parsed = validate();
    if (!parsed) return;

    setResolving(true);
    try {
      const fresh = await queryClient.fetchQuery({
        queryKey: queryKeys.document(orgId, document.id),
        queryFn: () => getDocument(orgId, document.id),
        staleTime: 0,
      });

      updateMutation.mutate(
        { version: fresh.version, title: parsed.title, content: parsed.content },
        {
          onSuccess: (saved) => finish(saved, "saved"),
          onError: (error) => {
            // Someone saved again in the seconds between. Same question, newer
            // numbers - not an error, and not a loop the code should run itself.
            const info = conflictInfo(error);
            if (info || isConflict(error)) {
              setConflict(info ?? { currentVersion: fresh.version, updatedAt: null });
            }
          },
        },
      );
    } catch {
      // The re-read failed (offline, or the document was deleted). Leave the
      // conflict on screen - the user's text is still in the editor, which is
      // the only thing that must not be lost here.
    } finally {
      setResolving(false);
    }
  }, [document, validate, queryClient, orgId, updateMutation, finish]);

  const restoreDraft = useCallback(() => {
    const stored = draft.load();
    if (stored) setValues({ title: stored.title, content: stored.content });
    setRecoverableDraft(null);
  }, [draft]);

  const discardDraft = useCallback(() => {
    draft.clear();
    setRecoverableDraft(null);
  }, [draft]);

  const mutation = document ? updateMutation : createMutation;
  const saveError =
    mutation.error && !isConflict(mutation.error)
      ? document
        ? documentSaveErrorMessage(mutation.error)
        : documentCreateErrorMessage(mutation.error)
      : null;

  return {
    values,
    setTitle,
    setContent,
    fieldErrors,
    titleMaxLength: TITLE_MAX_LENGTH,
    contentMaxLength: CONTENT_MAX_LENGTH,
    contentLength: values.content.length,
    dirty,
    saving: mutation.isPending,
    submit,
    saveError,
    conflict,
    discardMine,
    overwriteTheirs: () => void overwriteTheirs(),
    resolving,
    recoverableDraft,
    restoreDraft,
    discardDraft,
  };
}
