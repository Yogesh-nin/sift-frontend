import { EditDocumentScreen } from "@/components/documents/document-editor-screen";

/**
 * `/orgs/[orgId]/documents/[documentId]/edit`.
 *
 * Its own route rather than a mode on the read page, because the whole
 * lost-update contract is "send back the version you read" - a dedicated route
 * makes *which* version that was unambiguous, and gives the unsaved-changes guard
 * a single place to live. It costs no extra fetch: React Query serves the
 * document from the cache the read page already filled.
 */
export default async function EditDocumentPage({
  params,
}: PageProps<"/orgs/[orgId]/documents/[documentId]/edit">) {
  const { orgId, documentId } = await params;

  return <EditDocumentScreen orgId={orgId} documentId={documentId} />;
}
