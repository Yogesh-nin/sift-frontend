import { DocumentListPane } from "@/components/documents/document-list-pane";

/**
 * Two panes: the standing document list, and whatever is open beside it.
 *
 * The list lives in a **layout** rather than in the index page so it survives
 * navigation between `/documents`, `/documents/[id]`, and `/documents/new`.
 * That persistence is the whole point of the form — React keeps the pane
 * mounted, so its scroll position, its search term and its loaded pages are not
 * thrown away and re-fetched every time someone opens a document.
 *
 * `params` is a Promise in Next.js 16.
 */
export default async function DocumentsLayout({
  params,
  children,
}: LayoutProps<"/orgs/[orgId]/documents">) {
  const { orgId } = await params;

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <DocumentListPane orgId={orgId} />
      {children}
    </div>
  );
}
