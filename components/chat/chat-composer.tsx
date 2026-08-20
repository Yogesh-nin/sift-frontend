"use client";

import { useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { CHAT_QUESTION_MAX_LENGTH } from "@/lib/chat-config";

/**
 * The question box.
 *
 * A textarea rather than an input, because a good question here is often two
 * sentences - and because the backend accepts 4,000 characters, which is not a
 * single-line control's worth of text.
 *
 * **Enter sends, Shift+Enter breaks the line.** The convention for this form, and
 * the reason the `isComposing` guard exists: while an input method editor has a
 * candidate window open - typing Japanese, Chinese or Korean - Enter *commits the
 * candidate*, and treating it as submit sends a half-typed word. The backend
 * budgets CJK conversations honestly rather than under-counting them, so this is
 * not a hypothetical user.
 *
 * Unlike the search box two features away, this is not debounced or live in any
 * form: a question is asked when it is finished.
 */
export function ChatComposer({
  onSubmit,
  busy = false,
  disabled = false,
  placeholder = "Ask a question about your documents",
  label = "Your question",
  autoFocus = false,
}: {
  onSubmit: (question: string) => void;
  /** A turn is streaming. The box stays readable and typeable; only sending waits. */
  busy?: boolean;
  /** Nothing can be sent at all - the conversation is full, or it isn't loaded. */
  disabled?: boolean;
  placeholder?: string;
  label?: string;
  autoFocus?: boolean;
}) {
  const [question, setQuestion] = useState("");
  const canSend = question.trim().length > 0 && !busy && !disabled;

  function send() {
    if (!canSend) return;
    onSubmit(question);
    // Cleared here rather than by the caller: the question has left, and leaving
    // it in the box invites a second send of the same text against a 10/minute
    // ceiling.
    setQuestion("");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="relative"
    >
      <label htmlFor="chat-question" className="sr-only">
        {label}
      </label>
      <Textarea
        id="chat-question"
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          // See the file comment - committing an IME candidate is not a submit.
          if (event.nativeEvent.isComposing) return;
          event.preventDefault();
          send();
        }}
        // The server's own cap. Enforced here so a long paste is trimmed at the
        // keyboard rather than refused with a 400 after someone hit send.
        maxLength={CHAT_QUESTION_MAX_LENGTH}
        placeholder={placeholder}
        disabled={disabled}
        rows={2}
        autoFocus={autoFocus}
        // Room for the send button, which sits inside the field's bottom-right
        // corner rather than beside it - the field is the full width of the
        // reading column and a button outside it would push the text narrower.
        className="max-h-60 min-h-20 resize-none py-2.5 pr-12 leading-relaxed"
      />

      <div className="absolute right-2 bottom-2">
        <Button
          type="submit"
          size="icon"
          disabled={!canSend}
          loading={busy}
          aria-label="Send question"
          title="Send · Enter"
        >
          {busy ? null : <ArrowUp className="size-4" aria-hidden />}
        </Button>
      </div>
    </form>
  );
}
