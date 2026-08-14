/**
 * Feature switches for the document screens.
 *
 * One file, one constant, so turning a thing on is a one-line diff rather than a
 * hunt through components.
 */

/*
 * `SHOW_EMBEDDING_STATUS` used to live here, off, because nothing transitioned
 * `embeddingStatus` and every document sat at PENDING forever. M3 shipped the
 * worker, the states now move, and the flag is gone rather than pinned to `true`
 * — a switch with one reachable position is a comment pretending to be code.
 * What replaced it is `lib/embedding.ts`: the copy, and the polling schedule that
 * discovers a transition given there is no push channel.
 */

/** Documents per page. The backend's own default is 20; its ceiling is 100. */
export const DOCUMENTS_PAGE_SIZE = 20;

/**
 * How long the search box waits before asking the server.
 *
 * `q` is a server round trip per keystroke otherwise, and each one starts a fresh
 * keyset walk rather than filtering something already in hand.
 */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Fraction of `documentLimit` past which the UI starts warning about the quota.
 *
 * Warning early matters because the failure is a 402 on save — i.e. after someone
 * has already written the document.
 */
export const QUOTA_WARNING_THRESHOLD = 0.9;
