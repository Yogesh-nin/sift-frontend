/**
 * Feature switches for the document screens.
 *
 * One file, one constant, so turning a thing on is a one-line diff rather than a
 * hunt through components.
 */

/**
 * Whether to render `embeddingStatus` anywhere.
 *
 * **Off, and it must stay off until the backend's M3 embedding worker exists.**
 *
 * The field is real and the backend sets it honestly — but nothing transitions it
 * yet, so *every document in the product is `PENDING` forever*. Rendering that
 * faithfully would fill a working knowledge base with permanent "Not indexed yet"
 * badges and spinners that never resolve, which reads as a broken product rather
 * than an unfinished feature. The same reasoning `components/orgs/org-nav.tsx`
 * uses for not drawing tabs to screens that don't exist: a greyed-out promise is
 * still a promise.
 *
 * The plumbing is built and typed regardless, so switching this to `true` when M3
 * lands is the whole change on this side — plus deciding how the UI learns about
 * a transition, since there is no push channel and polling every PENDING document
 * would be its own problem.
 */
export const SHOW_EMBEDDING_STATUS = false;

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
