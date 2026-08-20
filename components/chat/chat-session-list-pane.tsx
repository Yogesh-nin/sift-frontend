"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import { cn } from "@/lib/utils";
import {
  flattenSessions,
  useChatSessionList,
} from "@/lib/hooks/use-chat-sessions";
import { chatErrorMessage } from "@/lib/chat-errors";
import { UNTITLED_SESSION } from "@/lib/chat-config";
import { useChatTurn } from "./chat-turn-provider";
import type { ChatSession } from "@/lib/api-types";

/**
 * The standing list of conversations, beside the open one.
 *
 * Structurally the document list pane's twin - same layout, same layout-hosted
 * persistence, same accessible "Load more" over an intersection observer - with
 * two differences that come from what a conversation is:
 *
 * **It is yours alone.** Sessions are private to whoever started them; there is
 * no organization-wide list to build, and no author to name on a row. Every row
 * here belongs to the person reading it, which is why the rows carry no byline
 * where a document row carries "Edited by Bob".
 *
 * **A row can be answering.** The turn keeps streaming when you switch away from
 * it, so the list marks the conversation an answer is landing in. Without that,
 * leaving a question and coming back looks like the question was lost.
 */
export function ChatSessionListPane({ orgId }: { orgId: string }) {
  const list = useChatSessionList(orgId);
  const params = useParams<{ sessionId?: string }>();
  const selectedId = params?.sessionId;
  const { turn } = useChatTurn();

  const sessions = flattenSessions(list.data?.pages);
  const loadError = list.error ? chatErrorMessage(list.error) : null;

  return (
    <div
      className={cn(
        // Same width as the document list pane, deliberately: they are the same
        // furniture in the same slot, and a rail whose neighbour changes width
        // as you move between sections reads as the layout shifting under you.
        "flex w-full min-w-0 shrink-0 flex-col border-border bg-surface-2 md:w-80 md:border-r lg:w-92",
        // A conversation is open: on a phone the transcript owns the screen.
        selectedId ? "hidden md:flex" : "flex",
      )}
    >
      <div className="shrink-0 border-b border-border px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-title-2 truncate text-foreground">Chat</h2>
          <Button size="sm" asChild>
            {/*
              A link to the index route rather than a button that creates a
              session: nothing is created until a question is asked, so "New"
              means "give me an empty question box", which is a navigation.
            */}
            <Link href={`/orgs/${orgId}/chat`}>
              <Plus className="size-4" aria-hidden />
              New
            </Link>
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {loadError ? (
          <div className="px-3 py-6">
            <p className="text-body-strong text-foreground">
              {loadError.title}
            </p>
            <p className="text-caption mt-1 text-muted-foreground">
              {loadError.detail}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => void list.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : list.isLoading ? (
          <LoadingRows />
        ) : sessions.length === 0 ? (
          <p className="text-caption px-3 py-8 leading-relaxed text-muted-foreground">
            No conversations yet. Ask a question and one starts here, named after
            what you asked.
          </p>
        ) : (
          <>
            {/* Separated rather than flush, matching the document list. */}
            <ul className="space-y-0.5">
              {sessions.map((session) => (
                <SessionRow
                  key={session.id}
                  orgId={orgId}
                  session={session}
                  selected={session.id === selectedId}
                  answering={
                    turn?.sessionId === session.id &&
                    turn.status === "streaming"
                  }
                />
              ))}
            </ul>
            <LoadMore
              hasMore={list.hasNextPage}
              loading={list.isFetchingNextPage}
              onLoadMore={() => void list.fetchNextPage()}
              shown={sessions.length}
            />
          </>
        )}
      </div>
    </div>
  );
}

/**
 * One conversation.
 *
 * A single `<Link>` and nothing else interactive, following the document row's
 * rule: rename and delete live on the conversation's own screen rather than as
 * controls nested inside a link.
 *
 * The stamp is `updatedAt` - last activity, which is also what the list is
 * ordered by, so the times read top to bottom in order instead of appearing
 * shuffled.
 */
function SessionRow({
  orgId,
  session,
  selected,
  answering,
}: {
  orgId: string;
  session: ChatSession;
  selected: boolean;
  answering: boolean;
}) {
  return (
    <li>
      <Link
        href={`/orgs/${orgId}/chat/${session.id}`}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "relative block rounded-md px-3 py-3 transition-colors",
          selected ? "bg-primary-subtle" : "hover:bg-muted",
        )}
      >
        {selected ? (
          <span
            aria-hidden
            className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary"
          />
        ) : null}

        <h3
          className={cn(
            "truncate text-foreground",
            selected && "font-semibold",
            // An untitled session is one whose first answer hasn't landed yet.
            // Italic rather than a different colour, so it reads as a placeholder
            // without dropping below the contrast the rest of the list holds.
            session.title === null && "italic",
          )}
        >
          {session.title ?? UNTITLED_SESSION}
        </h3>

        <span
          className="text-caption mt-1 block truncate text-muted-foreground"
          title={absoluteTime(session.updatedAt)}
        >
          {answering ? (
            // Text, not a spinner: it has to survive being read aloud, and a row
            // in a sidebar is not where an animation earns its place.
            <span className="text-primary">Answering…</span>
          ) : (
            relativeTime(session.updatedAt)
          )}
        </span>
      </Link>
    </li>
  );
}

/** Skeletons mirroring the real row's two-line geometry, so nothing jumps. */
function LoadingRows() {
  return (
    <ul aria-hidden className="space-y-0.5">
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className="px-3 py-3">
          <div className="h-3.5 w-3/5 animate-pulse rounded-sm bg-muted" />
          <div className="mt-2 h-3 w-2/5 animate-pulse rounded-sm bg-muted" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Auto-loads the next page when the sentinel scrolls into view, with a real
 * button as the actual control - the same arrangement as the document list, and
 * for the same reason: infinite scroll alone is unreachable by keyboard, so the
 * observer is the convenience and the button is the contract.
 */
function LoadMore({
  hasMore,
  loading,
  onLoadMore,
  shown,
}: {
  hasMore: boolean;
  loading: boolean;
  onLoadMore: () => void;
  shown: number;
}) {
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore]);

  if (!hasMore) {
    return shown > 0 ? (
      <p className="text-caption px-3 py-3 text-muted-foreground">
        {shown.toLocaleString("en")}{" "}
        {shown === 1 ? "conversation" : "conversations"}
      </p>
    ) : null;
  }

  return (
    <div ref={sentinel} className="px-3 py-3">
      <Button
        size="sm"
        variant="outline"
        block
        onClick={onLoadMore}
        loading={loading}
      >
        {loading ? "Loading" : "Load more"}
      </Button>
    </div>
  );
}
