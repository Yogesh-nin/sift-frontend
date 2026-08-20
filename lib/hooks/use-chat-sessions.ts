"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createChatSession,
  deleteChatSession,
  getChatSession,
  listChatSessions,
  renameChatSession,
} from "@/lib/api/chat";
import { queryKeys } from "@/lib/query-keys";
import { CHAT_SESSIONS_PAGE_SIZE } from "@/lib/chat-config";
import type {
  ChatSession,
  ChatSessionDetail,
  ChatSessionList,
  CreateChatSessionPayload,
  RenameChatSessionPayload,
} from "@/lib/api-types";

/**
 * Reads and writes for chat sessions - everything except taking a turn, which is
 * a stream and lives in `use-chat-turn.ts`.
 *
 * **Nothing here polls.** The document screens poll because a background worker
 * changes state under them with no push channel. A conversation only changes when
 * the person looking at it says something, and the one thing that arrives on its
 * own - an answer - arrives over a connection this client is already holding
 * open. A poll would be requests spent re-reading a transcript nobody else can
 * write to: sessions are private to their creator, so there is no second party.
 *
 * **None of these opt out of the global 403 redirect**, unlike the document
 * writes. Chat has no route that 403s for a reason other than membership - the
 * "this is not yours" case is a 404 by design - so a 403 genuinely means the org
 * in the URL is not one you belong to, and /orgs is where to go.
 */

/**
 * The session list, newest activity first.
 *
 * Keyset-paginated over the same envelope as the document list, so this is the
 * same `useInfiniteQuery` shape: `getNextPageParam` reads `nextCursor` and
 * nothing else, because a full page is not a signal that more exist.
 *
 * Worth knowing when reading a walk: the ordering key is `updatedAt`, so
 * answering an old conversation moves it to the front *during* pagination and a
 * later page may skip it. The backend documents this as intentional for a
 * conversation list, and it is - but it means the list is a view of recent
 * activity, not a stable index.
 */
export function useChatSessionList(orgId: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.chatSessionList(orgId),
    queryFn: ({ pageParam }) =>
      listChatSessions(orgId, {
        cursor: pageParam,
        limit: CHAT_SESSIONS_PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage: ChatSessionList) =>
      lastPage.nextCursor ?? undefined,
  });
}

/** Flattens the pages into the single list the pane renders. */
export function flattenSessions(
  pages: ChatSessionList[] | undefined,
): ChatSession[] {
  return pages?.flatMap((page) => page.data) ?? [];
}

/**
 * One session and its transcript.
 *
 * `staleTime: Infinity` - and this is not an optimisation, it is correctness.
 * The turn that is streaming right now writes its result into this cache entry
 * (see `use-chat-turn.ts`); a refetch on window focus, firing while an answer is
 * mid-flight, would replace the transcript with the server's copy, which does not
 * yet contain the turn being generated. The answer would vanish from the screen
 * and reappear seconds later. Nothing else writes to a session, so there is
 * nothing to go stale against.
 */
export function useChatSession(orgId: string, sessionId: string) {
  return useQuery({
    queryKey: queryKeys.chatSession(orgId, sessionId),
    queryFn: () => getChatSession(orgId, sessionId),
    staleTime: Infinity,
  });
}

/**
 * `POST /orgs/:orgId/chat/sessions`.
 *
 * Seeds the detail cache with an empty transcript, which is exactly true of a
 * session that has just been created and is what lets the screen paint the moment
 * it navigates rather than fetching a conversation it already knows is empty.
 *
 * The list is invalidated rather than patched: a new session sorts to the front
 * by `updatedAt`, but the cursor walk that produced the cached pages is what
 * decides where it actually lands.
 */
export function useCreateChatSession(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateChatSessionPayload = {}) =>
      createChatSession(orgId, payload),
    onSuccess: (session: ChatSession) => {
      queryClient.setQueryData<ChatSessionDetail>(
        queryKeys.chatSession(orgId, session.id),
        { ...session, messages: [] },
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chatSessionList(orgId),
      });
    },
  });
}

/**
 * `PATCH /orgs/:orgId/chat/sessions/:sessionId`.
 *
 * The response is the whole session *including its transcript*, so it is written
 * straight into the detail cache. Not optimistic: renaming is a deliberate, rare
 * action whose result is visible immediately either way, and an optimistic title
 * that lost a race would leave the sidebar disagreeing with the header.
 */
export function useRenameChatSession(orgId: string, sessionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RenameChatSessionPayload) =>
      renameChatSession(orgId, sessionId, payload),
    onSuccess: (session: ChatSessionDetail) => {
      queryClient.setQueryData(
        queryKeys.chatSession(orgId, sessionId),
        session,
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chatSessionList(orgId),
      });
    },
  });
}

/**
 * `DELETE /orgs/:orgId/chat/sessions/:sessionId`.
 *
 * Permanent - the messages cascade and there is no restore endpoint - which is
 * why the caller confirms first and offers no undo. `removeQueries` on the detail
 * entry rather than invalidating it: invalidating would refetch an id that is now
 * a 404 and paint an error on a screen the user is already leaving.
 */
export function useDeleteChatSession(orgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => deleteChatSession(orgId, sessionId),
    onSuccess: (_result, sessionId) => {
      queryClient.removeQueries({
        queryKey: queryKeys.chatSession(orgId, sessionId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chatSessionList(orgId),
      });
    },
  });
}
