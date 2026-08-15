"use client";

import { createContext, useContext } from "react";
import { useChatTurnState, type ChatTurnModel } from "@/lib/hooks/use-chat-turn";

/**
 * Makes the in-flight turn reachable from every chat route at once.
 *
 * A context rather than a prop, and it is one of the few places in this app that
 * earns one: the turn is started on `/chat` by the composer, rendered on
 * `/chat/[sessionId]` by the transcript, and indicated in the sidebar by the list
 * pane — three siblings under a layout, with no parent-child path between them.
 * `useChatTurnState` explains why it has to outlive the route change.
 *
 * `orgId` is passed in rather than read from a route context, following the rule
 * every data hook in this app follows: an org is named explicitly or not at all.
 */
const ChatTurnContext = createContext<ChatTurnModel | null>(null);

export function ChatTurnProvider({
  orgId,
  children,
}: {
  orgId: string;
  children: React.ReactNode;
}) {
  const model = useChatTurnState(orgId);

  return (
    <ChatTurnContext.Provider value={model}>{children}</ChatTurnContext.Provider>
  );
}

/** Throws outside the provider — a chat screen without it would silently never stream. */
export function useChatTurn(): ChatTurnModel {
  const model = useContext(ChatTurnContext);
  if (!model) {
    throw new Error("useChatTurn must be used inside the chat layout");
  }
  return model;
}
