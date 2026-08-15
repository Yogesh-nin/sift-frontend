import { ChatSessionListPane } from "@/components/chat/chat-session-list-pane";
import { ChatTurnProvider } from "@/components/chat/chat-turn-provider";

/**
 * Two panes: the standing list of conversations, and whichever one is open.
 *
 * The list lives in a layout for the reason the document list does — it survives
 * navigation between `/chat` and `/chat/[sessionId]`, keeping its scroll position
 * and loaded pages instead of re-fetching on every move.
 *
 * `ChatTurnProvider` is here for a stronger reason than persistence-as-polish.
 * A first question has to create a session before it can be asked, so the ask
 * starts on `/chat` and the answer belongs to `/chat/[sessionId]`. State owned by
 * either page would be unmounted by that navigation, aborting the fetch and
 * throwing away an answer the backend was already generating and charging for.
 * Owned here, the route change happens underneath a connection that stays open.
 *
 * `params` is a Promise in Next.js 16.
 */
export default async function ChatLayout({
  params,
  children,
}: LayoutProps<"/orgs/[orgId]/chat">) {
  const { orgId } = await params;

  return (
    <ChatTurnProvider orgId={orgId}>
      <div className="flex min-h-0 min-w-0 flex-1">
        <ChatSessionListPane orgId={orgId} />
        {children}
      </div>
    </ChatTurnProvider>
  );
}
