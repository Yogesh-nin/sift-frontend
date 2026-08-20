"use client";

import { useState } from "react";
import Link from "next/link";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChatComposer } from "./chat-composer";
import { ChatMessageView, StreamingAnswer } from "./chat-message";
import { useChatThread } from "@/lib/hooks/use-chat-thread";
import { useStickToBottom } from "@/lib/hooks/use-stick-to-bottom";
import { CHAT_TITLE_MAX_LENGTH } from "@/lib/chat-config";

/**
 * `/orgs/[orgId]/chat/[sessionId]` - one conversation.
 *
 * The frame is the standard one for this form and is worth stating because it is
 * a structural decision, not styling: **the transcript scrolls, the composer does
 * not**. The question box is the thing someone came here to use, and a box that
 * travels up the page as the answer grows is a box you have to chase.
 *
 * Three things can be on screen below the last persisted message, and they are
 * three different states rather than shades of one:
 *
 * - an answer streaming, with no id and no citations yet
 * - a turn that failed, showing the question, whatever text arrived, and why it
 *   stopped. It is offered again because **nothing was saved** - the backend
 *   commits a turn in one transaction after the stream ends, so a failure leaves
 *   the conversation exactly as it was
 * - nothing, when the transcript is simply what the server has
 */
export function ChatThread({
  orgId,
  sessionId,
}: {
  orgId: string;
  sessionId: string;
}) {
  const model = useChatThread(orgId, sessionId);

  // Streamed text is part of the signal, not just the message count: an answer
  // grows without adding a message, and the container has to follow it.
  const scrollRef = useStickToBottom<HTMLDivElement>(
    `${model.messages.length}:${model.turn?.answer.length ?? 0}:${model.turn?.status ?? ""}`,
  );

  if (model.loadError) {
    return (
      <div className="min-w-0 flex-1 overflow-y-auto bg-card">
        <div className="w-full max-w-[68ch] px-8 py-6">
          <Alert
            role="alert"
            title={model.loadError.title}
            icon={model.loadError.icon}
          >
            {model.loadError.detail}
          </Alert>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" onClick={model.retryLoad}>
              Try again
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/orgs/${orgId}/chat`}>Start a new conversation</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-card">
      <ThreadHeader model={model} />

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="w-full max-w-[68ch] space-y-6 px-8 py-6">
          {model.loading ? (
            <p className="text-muted-foreground" role="status">
              Loading this conversation…
            </p>
          ) : (
            model.messages.map((message) => (
              <ChatMessageView
                key={message.id}
                orgId={orgId}
                message={message}
              />
            ))
          )}

          {model.turn ? (
            <>
              <ChatMessageView
                orgId={orgId}
                message={{
                  // A local id for React's benefit only - this question is not on
                  // the server yet, and will arrive with a real one when the turn
                  // lands.
                  id: "pending-question",
                  role: "USER",
                  content: model.turn.question,
                  citations: [],
                  createdAt: new Date().toISOString(),
                }}
              />

              {model.turn.status === "streaming" ? (
                <StreamingAnswer text={model.turn.answer} />
              ) : (
                <FailedTurn model={model} />
              )}
            </>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 border-t border-border px-8 py-3">
        <div className="w-full max-w-[68ch]">
          {model.atTurnLimit ? (
            <div className="rounded-md border border-border bg-muted px-3 py-2.5">
              <p className="text-body-strong text-foreground">
                This conversation is full
              </p>
              <p className="text-caption mt-0.5 leading-relaxed text-muted-foreground">
                A conversation holds 200 turns.{" "}
                <Link
                  href={`/orgs/${orgId}/chat`}
                  className="text-primary hover:underline"
                >
                  Start a new one
                </Link>{" "}
                - every question searches your documents fresh, so nothing is
                lost by moving.
              </p>
            </div>
          ) : (
            <>
              <ChatComposer
                onSubmit={model.ask}
                busy={model.busy}
                disabled={model.loading}
                autoFocus
              />
              <p className="text-caption mt-1.5 text-muted-foreground">
                Answers come only from this organization&rsquo;s documents, with
                the sources listed. If they don&rsquo;t cover your question, it
                will say so rather than guess.
                {model.turnsRemaining !== null ? (
                  <>
                    {" "}
                    {model.turnsRemaining}{" "}
                    {model.turnsRemaining === 1 ? "turn" : "turns"} left in this
                    conversation.
                  </>
                ) : null}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Title, rename, delete. The title doubles as the page's h1. */
function ThreadHeader({ model }: { model: ReturnType<typeof useChatThread> }) {
  return (
    <header className="flex shrink-0 items-start gap-2 border-b border-border px-8 py-3">
      {model.renaming ? (
        <RenameForm model={model} />
      ) : (
        <h1 className="text-title-3 min-w-0 flex-1 truncate py-1 text-foreground">
          {model.title}
        </h1>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Conversation actions">
            <MoreHorizontal className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={model.startRename}>
            <Pencil className="size-4 text-muted-foreground" aria-hidden />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => model.setConfirmingDelete(true)}
            className="text-destructive"
          >
            <Trash2 className="size-4" aria-hidden />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={model.confirmingDelete}
        onOpenChange={model.setConfirmingDelete}
        title="Delete this conversation?"
        description="The questions and answers go with it. Your documents are untouched - this only removes the transcript, and it can't be undone."
        confirmLabel="Delete"
        confirmVariant="destructive"
        onConfirm={model.confirmDelete}
        loading={model.deleting}
        error={
          model.deleteError ? (
            <>
              <strong className="font-semibold">
                {model.deleteError.title}
              </strong>{" "}
              {model.deleteError.detail}
            </>
          ) : null
        }
      />
    </header>
  );
}

/**
 * Renaming in place.
 *
 * In the header rather than in a dialog: it is one field, it is reversible, and
 * a modal for a title is more ceremony than the action deserves. Escape cancels
 * and Enter saves, which is what an inline field has to do to be usable without
 * hunting for buttons.
 */
function RenameForm({ model }: { model: ReturnType<typeof useChatThread> }) {
  const [draft, setDraft] = useState(model.isUntitled ? "" : model.title);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        model.saveTitle(draft);
      }}
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      <Input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") model.cancelRename();
        }}
        maxLength={CHAT_TITLE_MAX_LENGTH}
        aria-label="Conversation title"
        placeholder="Name this conversation"
        autoFocus
        className="h-8 min-w-0 flex-1"
      />
      <Button type="submit" size="sm" loading={model.renameSaving}>
        Save
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={model.cancelRename}
      >
        Cancel
      </Button>

      {model.renameError ? (
        <p role="alert" className="text-caption text-destructive">
          {model.renameError.title}
        </p>
      ) : null}
    </form>
  );
}

/**
 * A turn that broke.
 *
 * Shows the partial answer when there is one, and says plainly that it was not
 * saved - which is both true and the least obvious thing about it. Without that
 * sentence the natural reading of half an answer is that the conversation is now
 * in some half-finished state, and asking again would make it worse.
 */
function FailedTurn({ model }: { model: ReturnType<typeof useChatThread> }) {
  const turn = model.turn;
  if (!turn || !turn.error) return null;

  return (
    <div>
      {turn.answer ? (
        <p className="mb-3 whitespace-pre-wrap text-muted-foreground">
          {turn.answer}
        </p>
      ) : null}

      <Alert role="alert" title={turn.error.title} icon={turn.error.icon}>
        {turn.error.detail}
      </Alert>

      <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={model.retryTurn} disabled={model.busy}>
          Ask again
        </Button>
        <Button size="sm" variant="ghost" onClick={model.dismissTurn}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
