/**
 * The numbers the search screen runs on.
 *
 * Its own file rather than a corner of `documents-config.ts`, because the two
 * screens are governed by different economics and putting the constants together
 * invites copying the wrong one. The document list's `?q=` is a `LIKE` over a
 * column: cheap, debounced per keystroke, effectively free to repeat. A search is
 * an embedding call to a paid model behind a 30/minute ceiling.
 *
 * backend: src/search/search.constants.ts
 */

/**
 * How many hits to ask for.
 *
 * The backend's own default is 10 and its ceiling 50. Twenty suits a full page
 * rather than a sidebar, and - this being the part that matters - **there is no
 * second page to fall back on**. `nextCursor` is always `null` by design, so this
 * number is the entire result set. Raising it is the documented way to see more.
 */
export const SEARCH_RESULT_LIMIT = 20;

/**
 * backend: MAX_QUERY_LENGTH. Over this is a 400.
 *
 * Capped on the input for the same reason the title filter is: the endpoint's 400
 * copy talks about invalid parameters, which is not what happened if somebody
 * pasted three paragraphs into a search box.
 */
export const SEARCH_QUERY_MAX_LENGTH = 1_000;
