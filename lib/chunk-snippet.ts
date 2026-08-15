/**
 * Separating a chunk's heading breadcrumb from its body text.
 *
 * The backend prefixes each chunk with the headings it sits under before
 * embedding it, so a fragment reading "submit it before the 15th" carries a
 * retrievable subject. What it stores is the prefixed string — `Handbook ›
 * Payroll\n\nSubmit it before the 15th` — because stored content is exactly what
 * the vector represents, and it deliberately does *not* ship a separate
 * `headingPath` field. That equivalence is worth more to the backend than this
 * function's convenience is, so splitting it back apart is the client's problem.
 *
 * **This is a heuristic, and it is tuned to fail in the harmless direction.** The
 * only signal is the ` › ` separator, so:
 *
 *   - a chunk under two or more headings splits correctly
 *   - a chunk under exactly *one* heading has no separator, so its breadcrumb
 *     stays in the snippet text — a slightly redundant first line, and nothing
 *     more
 *   - a chunk under no headings is returned untouched
 *
 * The opposite bias would be worse: guessing that a short first line is a
 * breadcrumb would move real content out of the snippet and into a label, which
 * is how a search result ends up hiding the sentence that matched.
 *
 * backend: src/embeddings/embeddings.constants.ts — HEADING_PATH_SEPARATOR
 */

const HEADING_PATH_SEPARATOR = " › ";
const PREFIX_BOUNDARY = "\n\n";

export interface ChunkSnippet {
  /** The heading trail, or `null` when there isn't a recognizable one. */
  headingPath: string | null;
  /** The chunk text with the breadcrumb removed, if one was found. */
  text: string;
}

export function splitHeadingPath(content: string): ChunkSnippet {
  const boundary = content.indexOf(PREFIX_BOUNDARY);
  if (boundary === -1) return { headingPath: null, text: content };

  const candidate = content.slice(0, boundary);
  if (!candidate.includes(HEADING_PATH_SEPARATOR)) {
    return { headingPath: null, text: content };
  }

  return {
    headingPath: candidate,
    text: content.slice(boundary + PREFIX_BOUNDARY.length),
  };
}
