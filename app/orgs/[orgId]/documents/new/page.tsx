import { DocumentEditorScreen } from "@/components/documents/document-editor-screen";

/**
 * `/orgs/[orgId]/documents/new`.
 *
 * No role gate: any member of the organization may create a document, which is
 * the backend's rule too (D-49 — a knowledge base only admins can add to doesn't
 * get added to).
 */
export default async function NewDocumentPage({
  params,
}: PageProps<"/orgs/[orgId]/documents/new">) {
  const { orgId } = await params;

  return <DocumentEditorScreen orgId={orgId} />;
}
