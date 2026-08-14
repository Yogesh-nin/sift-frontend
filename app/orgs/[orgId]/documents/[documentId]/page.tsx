import { DocumentScreen } from "@/components/documents/document-screen";

export default async function DocumentPage({
  params,
}: PageProps<"/orgs/[orgId]/documents/[documentId]">) {
  const { orgId, documentId } = await params;

  return <DocumentScreen orgId={orgId} documentId={documentId} />;
}
