import type { Metadata } from "next";
import { ChatThread } from "@/components/chat/chat-thread";

export const metadata: Metadata = {
  title: "Chat · Sift",
  robots: { index: false, follow: false },
};

/**
 * `/orgs/[orgId]/chat/[sessionId]` - one conversation.
 *
 * The id is in the URL for the same reason `orgId` is: a conversation is a place
 * you can be, so it survives a refresh and the Back button moves between
 * conversations. Unlike a document link, this one is **not shareable** - sessions
 * are private to whoever started them, and a colleague opening this URL gets a
 * 404 by design.
 *
 * `params` is a Promise in Next.js 16.
 */
export default async function ChatSessionPage({
  params,
}: PageProps<"/orgs/[orgId]/chat/[sessionId]">) {
  const { orgId, sessionId } = await params;

  return <ChatThread orgId={orgId} sessionId={sessionId} />;
}
