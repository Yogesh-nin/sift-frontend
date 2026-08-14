"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { DocumentFormValues } from "@/lib/validation/documents";

/**
 * Keeps an in-progress document body alive across a reload.
 *
 * **Why this exists.** The two things most likely to interrupt an edit both
 * destroy React state: a 409 the user resolves by reloading, and a session that
 * expires mid-write and bounces through /login. Losing a page of someone's
 * writing to either is the worst failure this feature has, and it is entirely
 * avoidable.
 *
 * **Why `sessionStorage` and not `localStorage`.** A draft is another
 * organization's content sitting on whatever machine it was typed on.
 * `sessionStorage` is scoped to the tab and dies with it, so an abandoned draft
 * doesn't outlive the session on a shared computer — the same instinct behind not
 * caching document bodies anywhere durable. It is cleared explicitly on a
 * successful save, so the restore prompt only ever appears for work that really
 * was interrupted.
 *
 * This is a convenience, not a guarantee: `sessionStorage` can be full,
 * disabled, or blocked by privacy settings, so every access is wrapped and every
 * failure is silent. A draft that fails to save must never break the editor it
 * was meant to protect.
 */

const PREFIX = "sift.draft";

/** `new` for the create screen, which has no id yet but still deserves a draft. */
function draftKey(orgId: string, documentId: string | undefined): string {
  return `${PREFIX}.${orgId}.${documentId ?? "new"}`;
}

interface StoredDraft extends DocumentFormValues {
  /**
   * The version the draft was based on. On the edit screen a draft built against
   * an older version than the one now on the server is not restorable as-is —
   * the user has to be told rather than silently handed a stale base.
   */
  version: number | null;
  savedAt: string;
}

function read(key: string): StoredDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { title, content, version, savedAt } = parsed as Partial<StoredDraft>;
    if (typeof title !== "string" || typeof content !== "string") return null;
    return {
      title,
      content,
      version: typeof version === "number" ? version : null,
      savedAt: typeof savedAt === "string" ? savedAt : "",
    };
  } catch {
    // Quota, disabled storage, or something that isn't ours under our key.
    return null;
  }
}

export function useDocumentDraft(
  orgId: string,
  documentId: string | undefined,
) {
  const key = draftKey(orgId, documentId);

  // `key` is a dependency of all three rather than being captured in a ref: each
  // callback then closes over the key that was current when it was created, so
  // navigating between two documents can't leave a pending `clear` pointed at
  // the previous one's draft.
  const save = useCallback(
    (values: DocumentFormValues, version: number | null) => {
      try {
        const draft: StoredDraft = {
          ...values,
          version,
          savedAt: new Date().toISOString(),
        };
        sessionStorage.setItem(key, JSON.stringify(draft));
      } catch {
        // Storage full or unavailable. The editor keeps working from React state.
      }
    },
    [key],
  );

  const clear = useCallback(() => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Nothing to do — the draft is stale at worst.
    }
  }, [key]);

  const load = useCallback((): StoredDraft | null => read(key), [key]);

  return useMemo(() => ({ save, clear, load }), [save, clear, load]);
}

/**
 * Warns before the browser discards unsaved work.
 *
 * Covers reload, tab close, and navigation to another origin. It deliberately
 * does **not** cover in-app navigation: the App Router has no supported way to
 * block a client-side route change, and the honest mitigation for that case is
 * the draft above rather than a hook that pretends to intercept something it
 * can't. In-app exits from the editor go through its own controls, which ask.
 */
export function useWarnOnUnload(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    const handler = (event: BeforeUnloadEvent) => {
      // The message is ignored by every current browser — calling preventDefault
      // is the whole API now — but the assignment is what older ones needed.
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [enabled]);
}
