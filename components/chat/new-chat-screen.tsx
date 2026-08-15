"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { ChatComposer } from "./chat-composer";
import { useChatTurn } from "./chat-turn-provider";
import { useCreateChatSession } from "@/lib/hooks/use-chat-sessions";
import { chatErrorMessage } from "@/lib/chat-errors";

/**
 * `/orgs/[orgId]/chat` — where a conversation starts.
 *
 * ## Why the first question creates the session, rather than a "New chat" button
 *
 * The backend needs a session before it will take a question, so something has to
 * create one. Doing it on a button press produces empty conversations every time
 * someone opens the screen and changes their mind — permanent clutter in the
 * sidebar, one row per abandoned intention. Doing it on the first *question*
 * means a conversation exists exactly when there is something in it.
 *
 * The cost is that this screen has to hand a running answer to a different route.
 * That is what the layout's `ChatTurnProvider` is for: the ask is started here,
 * the navigation happens underneath it, and the stream is never interrupted. Note
 * the order below — the turn is started *before* the push, so the transcript is
 * already showing it by the time it mounts.
 *
 * ## What the copy has to say, and why
 *
 * That answers come only from this organization's documents. Everything about
 * this screen looks like a general-purpose assistant, and it is not one: ask it
 * the capital of France and it will decline, because the retrieved passages don't
 * cover it. Setting that expectation before the first question is cheaper than
 * explaining the first refusal.
 */
export function NewChatScreen({ orgId }: { orgId: string }) {
  const router = useRouter();
  const createSession = useCreateChatSession(orgId);
  const { ask, busy } = useChatTurn();

  // `mutate` with a callback rather than `await mutateAsync`: the failure is
  // already rendered from `createSession.error` below, and an awaited call whose
  // rejection nobody catches is an unhandled promise rejection as well as an
  // error message.
  function start(question: string) {
    createSession.mutate(
      {},
      {
        onSuccess: (session) => {
          // Start the turn first, then navigate. The provider lives in the
          // layout, so the fetch survives the route change; reversing these
          // would leave a frame where the new transcript renders empty.
          ask(session.id, question);
          router.push(`/orgs/${orgId}/chat/${session.id}`);
        },
      },
    );
  }

  const error = createSession.error
    ? chatErrorMessage(createSession.error)
    : null;

  return (
    <div className="min-w-0 flex-1 overflow-y-auto bg-card">
      <div className="w-full max-w-[68ch] px-8 py-10">
        <h1 className="text-title-1 text-foreground">
          Ask about your documents
        </h1>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          Questions are answered from what this organization has written, and
          every answer lists the passages it drew on. If the documents
          don&rsquo;t cover something, it says so instead of guessing — this is
          not a general-purpose assistant, and that is the point.
        </p>

        <div className="mt-6">
          <ChatComposer
            onSubmit={start}
            busy={busy || createSession.isPending}
            placeholder="What do you want to know?"
            autoFocus
          />
        </div>

        {error ? (
          <Alert
            role="alert"
            className="mt-3"
            title={error.title}
            icon={error.icon}
          >
            {error.detail}
          </Alert>
        ) : null}

        <div className="mt-10 border-t border-border pt-6">
          <h2 className="text-body-strong text-foreground">
            What it can and can&rsquo;t do
          </h2>
          <ul className="mt-2 max-w-[60ch] list-disc space-y-1.5 pl-5 leading-relaxed text-muted-foreground">
            <li>
              It matches by meaning, so your wording need not match the
              document&rsquo;s — a question about time off finds the leave
              policy.
            </li>
            <li>
              It reads only this organization&rsquo;s documents, and only the
              handful of passages closest to each question.
            </li>
            <li>
              A document saved moments ago isn&rsquo;t available until it has
              been indexed — its own page shows where it stands.
            </li>
            <li>
              Follow-up questions keep their context, so &ldquo;what about
              contractors?&rdquo; works as a second question.
            </li>
          </ul>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Looking for a specific passage rather than an answer?{" "}
            <Link
              href={`/orgs/${orgId}/search`}
              className="text-primary hover:underline"
            >
              Search
            </Link>{" "}
            returns the passages themselves, with no model writing over them.
          </p>
        </div>
      </div>
    </div>
  );
}
