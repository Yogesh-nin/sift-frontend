/**
 * Limits the chat screens mirror from the backend.
 *
 * Every one of these is a value the server enforces - they are duplicated here so
 * the UI can stop someone *before* a refusal rather than explain one afterwards.
 * That makes them a drift risk, so each names the constant it mirrors.
 */

/** backend: `MAX_QUESTION_LENGTH`. Longer is a document, and this product has somewhere else to put those. */
export const CHAT_QUESTION_MAX_LENGTH = 4000;

/** backend: `MAX_SESSION_TITLE_LENGTH`. */
export const CHAT_TITLE_MAX_LENGTH = 200;

/**
 * Sessions per page of the list.
 *
 * The backend's own default is 20 and its ceiling is 100. Matched rather than
 * raised: the list is a sidebar, and the only thing a bigger page buys is a
 * slower first paint of the screen someone came here to type into.
 */
export const CHAT_SESSIONS_PAGE_SIZE = 20;

/**
 * What an untitled session is called on screen.
 *
 * `title` is null until the first question, and a session only exists once
 * someone has asked one - so this is normally visible for the second or two a
 * first answer takes, not as a permanent state.
 */
export const UNTITLED_SESSION = "New conversation";
