import type { Metadata } from "next";
import { NewChatScreen } from "@/components/chat/new-chat-screen";

export const metadata: Metadata = {
  title: "Chat · Sift",
  robots: { index: false, follow: false },
};

/**
 * `/orgs/[orgId]/chat` - the empty question box.
 *
 * No session exists yet, and none is created until a question is asked. See
 * `NewChatScreen` for why that ordering is deliberate rather than incidental.
 */
export default async function ChatPage({
  params,
}: PageProps<"/orgs/[orgId]/chat">) {
  const { orgId } = await params;

  return <NewChatScreen orgId={orgId} />;
}
