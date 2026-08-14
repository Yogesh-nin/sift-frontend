import { NoDocumentSelected } from "@/components/documents/no-document-selected";

/**
 * `/orgs/[orgId]/documents`.
 *
 * The list itself lives in this route's layout, so it stays mounted across every
 * child route. What remains for the index page is the content pane's
 * nothing-selected state.
 */
export default function DocumentsPage() {
  return <NoDocumentSelected />;
}
