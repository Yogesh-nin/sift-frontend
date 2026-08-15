"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/** How far from the bottom still counts as "reading the newest thing", in pixels. */
const THRESHOLD = 80;

/**
 * Keeps a scroll container pinned to its newest content — but only while the
 * reader is already there.
 *
 * The condition is the whole point. A transcript that scrolls to the bottom
 * unconditionally is unusable while an answer streams: someone who has scrolled
 * back to check an earlier turn is yanked forward every few hundred milliseconds
 * as tokens arrive. So "are they at the bottom?" is tracked from the container's
 * own scroll events — the user's position, sampled as they move — and the
 * automatic scroll only fires when that says yes.
 *
 * Deliberately *not* measured inside the same effect that scrolls: layout
 * effects run after React has already mutated the DOM, so by then the container
 * has grown and every reader looks like they are far from the bottom. The
 * listener is what makes the measurement a fact about the person rather than
 * about the content.
 *
 * `useLayoutEffect` to do the scrolling, because it has to land in the same frame
 * as the paint that added the content — after paint, the jump is visible.
 *
 * @param signal Something that changes whenever content is appended, e.g.
 *   `` `${messages.length}:${streamedText.length}` ``. A single value rather than
 *   a dependency array so its length cannot vary between renders.
 */
export function useStickToBottom<T extends HTMLElement>(signal: unknown) {
  const ref = useRef<T | null>(null);
  const atBottom = useRef(true);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const onScroll = () => {
      atBottom.current =
        element.scrollHeight - element.scrollTop - element.clientHeight <
        THRESHOLD;
    };

    // `passive`: this never calls preventDefault, and saying so keeps it off the
    // path that can block scrolling.
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => element.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !atBottom.current) return;
    element.scrollTop = element.scrollHeight;
  }, [signal]);

  return ref;
}
