import type { DocumentSummary, Role } from "@/lib/api-types";

/**
 * Who may modify a document — a mirror of the backend's
 * `src/documents/document-permissions.ts`, kept under the same filename so the
 * two are easy to diff when the rule changes.
 *
 * **The rule:** anyone in the organization can create documents; only the author,
 * or an ADMIN/OWNER, can edit or delete one.
 *
 * This decides what to *draw*. It is not security and cannot be — the backend
 * re-checks on every request, and the screens still map its 403 to real copy
 * rather than assuming a hidden button was enough. The reason to have it at all
 * is that a list showing Edit on every row, most of which fail, is worse than one
 * that shows it where it works.
 *
 * Everything it needs is already loaded: `createdBy.id` comes with each list row,
 * and the viewer's id and role come from `/auth/me`. No extra request.
 */
export function canMutateDocument(
  viewerUserId: string | undefined,
  viewerRole: Role | undefined,
  document: Pick<DocumentSummary, "createdBy">,
): boolean {
  // Undefined means "/auth/me hasn't answered yet" — not "no". Drawing the
  // controls as forbidden during load makes them flicker in on every cold start,
  // so callers get `false` here and should treat the whole row as still loading.
  if (!viewerUserId || !viewerRole) return false;

  if (viewerRole === "OWNER" || viewerRole === "ADMIN") return true;

  return viewerUserId === document.createdBy.id;
}
