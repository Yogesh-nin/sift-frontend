import type { EmbeddingStatus } from "@/lib/api-types";

/**
 * Everything the UI needs to say about a document's search index, in one place.
 *
 * The backend's M3 pipeline is asynchronous and has **no push channel** - a
 * document is saved, a BullMQ job embeds it a second or two later, and nothing
 * tells the browser. So the two things this file owns are the *words* for each
 * state (shared by the list badge and the document's indexing panel, which would
 * otherwise drift into two vocabularies for one fact) and the *polling schedule*
 * that discovers a transition.
 */

/**
 * Statuses that will change on their own, and are therefore worth polling for.
 *
 * `FAILED` is deliberately not one of them: the backend's reconciler explicitly
 * **never** retries a failed document (that's what `POST .../reembed` is for), so
 * polling it would be an infinite request loop waiting for something that has
 * already decided not to happen.
 */
export function isEmbeddingInFlight(
  status: EmbeddingStatus | undefined,
): boolean {
  return status === "PENDING" || status === "PROCESSING";
}

export interface EmbeddingCopy {
  /** Terse, for a list row. */
  badge: string;
  /** The indexing panel's heading. */
  headline: string;
  /** One sentence under it. */
  detail: string;
}

/**
 * The copy for each state.
 *
 * Two judgements are baked in here:
 *
 * **`FAILED` is not a broken document.** The save succeeded, everyone can read
 * it, and the only casualty is its search index. Copy that reads like data loss
 * would be a lie that sends people to re-type a document that is sitting right
 * there.
 *
 * **Search now exists, and this copy still doesn't send anyone to it.** The
 * temptation once M4 shipped was to make `READY` read "find it in search" - but
 * these words appear on a list row and a panel *about one document*, where the
 * useful fact is whether this document is indexed, not where to go next. The
 * state that would most want a link, `FAILED`, is precisely the one where search
 * cannot find the document, so a link there would be worse than none.
 */
export const EMBEDDING_COPY: Record<EmbeddingStatus, EmbeddingCopy> = {
  PENDING: {
    badge: "Not indexed yet",
    headline: "Waiting to be indexed",
    detail:
      "Indexing runs in the background and usually finishes within a few seconds of a save.",
  },
  PROCESSING: {
    badge: "Indexing",
    headline: "Indexing now",
    detail:
      "Splitting this document into sections and generating embeddings for each one.",
  },
  READY: {
    badge: "Indexed",
    headline: "Indexed",
    detail:
      "This document has been split into sections and embedded, so it can be retrieved by meaning rather than by exact wording.",
  },
  FAILED: {
    badge: "Indexing failed",
    headline: "Indexing failed",
    detail:
      "The document itself is safe and everyone can still read it - only its search index is missing. Re-indexing will try again.",
  },
};

/* ---------------------------------------------------------------- *
 * Polling
 * ---------------------------------------------------------------- */

/**
 * When to stop asking.
 *
 * A give-up is not optional here. The backend splits producer from consumer with
 * `EMBEDDING_WORKER_ENABLED`, so a deployment can legitimately run with **no
 * worker at all** - in which case `PENDING` is permanent, and a poll with no
 * ceiling would hammer the API forever on a document that will never move. The
 * panel keeps a "Check again" control for exactly this case, so giving up costs
 * one click rather than the truth.
 */
export const EMBEDDING_POLL_GIVE_UP_MS = 5 * 60_000;

/**
 * `[elapsed before this rung expires, interval to use on it]`.
 *
 * Fast at first because the backend measured create → `READY` at 1–2 seconds, so
 * the interesting transition almost always happens inside the first rung; slower
 * afterwards because anything still pending at a minute is queued behind
 * something, not about to land.
 *
 * **The list is deliberately slower than the detail**, and that is a rate-limit
 * decision rather than a taste one: both poll at once while a document you have
 * open is indexing, the backend's global throttle is 100 requests/minute, and the
 * detail schedule alone already spends 30 of them. A list poll is also a refetch
 * of *every* page loaded so far, which the detail's single request is not.
 */
const DETAIL_SCHEDULE: readonly (readonly [number, number])[] = [
  [20_000, 2_000],
  [60_000, 5_000],
  [EMBEDDING_POLL_GIVE_UP_MS, 15_000],
];

const LIST_SCHEDULE: readonly (readonly [number, number])[] = [
  [20_000, 5_000],
  [60_000, 10_000],
  [EMBEDDING_POLL_GIVE_UP_MS, 30_000],
];

export type EmbeddingPollTarget = "detail" | "list";

/**
 * How long to wait before the next poll, or `false` to stop.
 *
 * Pure, and takes elapsed time rather than an attempt count, because the two stop
 * agreeing the moment React Query pauses polling for a backgrounded tab - which
 * it does by default, and which is the behaviour we want.
 */
export function embeddingPollInterval(
  elapsedMs: number,
  target: EmbeddingPollTarget = "detail",
): number | false {
  const schedule = target === "list" ? LIST_SCHEDULE : DETAIL_SCHEDULE;

  for (const [until, interval] of schedule) {
    if (elapsedMs < until) return interval;
  }
  return false;
}
