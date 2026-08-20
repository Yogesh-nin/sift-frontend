"use client";

import { useCallback, useRef } from "react";
import {
  embeddingPollInterval,
  type EmbeddingPollTarget,
} from "@/lib/embedding";

/**
 * A clock for React Query's `refetchInterval`, so polling backs off over time.
 *
 * Every consumer wants the same shape: poll quickly while a document is between
 * states, slow down as it drags, and give up rather than ask forever. That
 * schedule is pure and lives in `lib/embedding.ts`; the only stateful part is
 * *when the current in-flight stretch began*, which is what this holds.
 *
 * The ref is written from inside the returned callback rather than during render.
 * `refetchInterval` is called by React Query outside the render pass, so this is
 * an ordinary mutation of instance state and not a render side effect.
 *
 * One clock per query - call the hook once per query, not once per component.
 * Sharing one across two queries would let whichever polled first decide the
 * other's backoff.
 */
export function useEmbeddingPollClock(target: EmbeddingPollTarget = "detail") {
  const startedAt = useRef<number | null>(null);

  return useCallback(
    (inFlight: boolean): number | false => {
      if (!inFlight) {
        // Reset, so a *later* edit gets the fast schedule again instead of
        // inheriting the elapsed time of the pass that already finished.
        startedAt.current = null;
        return false;
      }

      startedAt.current ??= Date.now();
      return embeddingPollInterval(Date.now() - startedAt.current, target);
    },
    [target],
  );
}
