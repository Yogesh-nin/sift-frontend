"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import {
  documentDeleteErrorMessage,
  documentReadErrorMessage,
} from "@/lib/document-errors";
import { canMutateDocument } from "@/lib/document-permissions";
import type { Document } from "@/lib/api-types";
import { useDocument } from "./use-documents";
import { useDeleteDocument } from "./use-document-mutations";
import { useCurrentUser } from "./use-current-user";
import { useOrgMembership } from "./use-org-membership";

/**
 * Everything the read screen does. No JSX.
 *
 * The delete flow lives here rather than in a separate hook because its confirm
 * dialog, its busy state and its error all belong to this one document.
 */
export interface DocumentScreenModel {
  document: Document | undefined;
  /** True while `document` is the summary seeded from the list — body not in yet. */
  bodyPending: boolean;
  loading: boolean;
  loadError: AuthErrorMessage | null;

  canEdit: boolean;

  confirmingDelete: boolean;
  askToDelete: () => void;
  cancelDelete: () => void;
  confirmDelete: () => void;
  deleting: boolean;
  deleteError: AuthErrorMessage | null;
}

export function useDocumentScreen(
  orgId: string,
  documentId: string,
): DocumentScreenModel {
  const router = useRouter();
  const query = useDocument(orgId, documentId);
  const deleteMutation = useDeleteDocument(orgId);
  const { data: user } = useCurrentUser();
  const { role } = useOrgMembership(orgId);

  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const confirmDelete = useCallback(() => {
    deleteMutation.mutate(documentId, {
      onSuccess: () => {
        setConfirmingDelete(false);
        // `replace`, not `push`: the document is gone, so leaving it in history
        // means Back lands on a guaranteed 404.
        router.replace(`/orgs/${orgId}/documents`);
      },
      // Deliberately left open on failure — the dialog is where the reason is
      // shown, and closing it would hide the explanation.
    });
  }, [deleteMutation, documentId, router, orgId]);

  return {
    document: query.data,
    bodyPending: query.isPlaceholderData,
    loading: query.isPending,
    loadError: query.error ? documentReadErrorMessage(query.error) : null,

    canEdit: query.data
      ? canMutateDocument(user?.id, role, query.data)
      : false,

    confirmingDelete,
    askToDelete: () => setConfirmingDelete(true),
    cancelDelete: () => setConfirmingDelete(false),
    confirmDelete,
    deleting: deleteMutation.isPending,
    deleteError: deleteMutation.error
      ? documentDeleteErrorMessage(deleteMutation.error)
      : null,
  };
}
