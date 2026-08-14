import { FileText } from "lucide-react";

/**
 * The content pane at `/documents` with nothing open yet.
 *
 * A two-pane layout always has this state, and it is worth designing rather than
 * leaving blank: on a wide screen the list is already visible beside it, so the
 * useful thing to say is "pick one", not to repeat the list's own empty state or
 * duplicate its New button. It is hidden below `md`, where the list pane *is*
 * the whole screen and there is nothing to sit beside.
 */
export function NoDocumentSelected() {
  return (
    <div className="hidden min-w-0 flex-1 items-center justify-center bg-card p-8 md:flex">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex size-11 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <FileText className="size-5" aria-hidden />
        </span>
        <p className="text-title-3 mt-4 text-foreground">
          Select a document to read it
        </p>
        <p className="mt-1.5 leading-relaxed text-muted-foreground">
          Everything this organization has written down, searchable by title
          today and by meaning once semantic search lands.
        </p>
      </div>
    </div>
  );
}
