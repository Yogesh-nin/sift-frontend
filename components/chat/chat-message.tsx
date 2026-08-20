import { Markdown } from "@/components/documents/markdown";
import { Citations } from "./citations";
import type { ChatMessage as ChatMessageModel } from "@/lib/api-types";

/**
 * One message in a transcript.
 *
 * ## The two voices
 *
 * A question is a short, self-authored thing and gets a contained bubble, ranged
 * right. An answer is prose that must be read carefully and gets the full
 * measure, ranged left, with no bubble at all - the same treatment a document
 * body gets, because that is what it is made of. Asymmetric on purpose: two
 * matching bubbles make a transcript read as a chat log, and this one is meant to
 * be read as an answer with its sources.
 *
 * ## Both sides render through `<Markdown>`
 *
 * The assistant's content is model output and the user's is whatever they typed;
 * neither is sanitized, and neither is trusted. `<Markdown>` is the app's only
 * text-to-DOM path and is safe by construction - it builds a React element tree
 * and never touches `dangerouslySetInnerHTML`, so raw HTML in either becomes
 * text. Routing both through it also means an answer's lists, tables and code
 * fences read exactly like the documents they were drawn from.
 *
 * A question is markdown-rendered rather than pre-wrapped plain text for one
 * concrete reason: people paste snippets and error messages into questions, and
 * a fenced block should look like one on the way in as well as on the way out.
 */
export function ChatMessageView({
  orgId,
  message,
}: {
  orgId: string;
  message: ChatMessageModel;
}) {
  if (message.role === "USER") {
    return (
      <article className="flex justify-end">
        {/* `max-w` rather than a fixed width: a three-word question should be a
            three-word bubble, not an empty banner. */}
        <div className="max-w-[85%] rounded-xl rounded-br-sm bg-primary-subtle px-3.5 py-2.5">
          <h3 className="sr-only">You asked</h3>
          <Markdown>{message.content}</Markdown>
        </div>
      </article>
    );
  }

  return (
    <article>
      <h3 className="sr-only">Answer</h3>
      <Markdown>{message.content}</Markdown>
      <Citations orgId={orgId} citations={message.citations} />
    </article>
  );
}

/**
 * The answer currently streaming.
 *
 * Separate from the persisted message above because it is a different fact: this
 * has no id, no citations yet, and does not exist on the server. It carries a
 * caret so the difference between "thinking" and "finished" is visible without
 * reading the text, and an `aria-live` region so it is available to a screen
 * reader - `polite`, not `assertive`, because an answer announced token by token
 * over an assertive region would interrupt itself continuously.
 *
 * Rendered as markdown while incomplete, which briefly shows an unclosed `**` as
 * literal asterisks before it resolves. The alternative - plain text until the
 * stream ends, then markdown - reflows the whole answer at the moment someone
 * starts reading it, which is worse.
 */
export function StreamingAnswer({ text }: { text: string }) {
  return (
    <article aria-live="polite" aria-busy>
      <h3 className="sr-only">Answer, in progress</h3>

      {text ? (
        <Markdown>{text}</Markdown>
      ) : (
        // Before the first token. Says what is actually happening - the question
        // is being embedded and matched against documents before a word of the
        // answer exists - rather than showing an anonymous spinner.
        <p className="text-muted-foreground">Reading your documents…</p>
      )}

      <span
        aria-hidden
        className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-xs bg-primary align-baseline"
      />
    </article>
  );
}
