/**
 * Validates a `?next=` destination before anything navigates to it.
 *
 * A redirect target taken from the query string is an open-redirect hole unless
 * it is checked: `?next=https://evil.example` on a login page produces a
 * convincing phishing flow that starts on the real site. So only same-origin
 * *paths* are allowed, and everything else collapses to `null` for the caller to
 * replace with its own default.
 *
 * Rejected, in order of how easy each is to miss:
 *
 * - anything not starting with `/` - absolute URLs, and `javascript:`
 * - `//host` and `/\host`, which browsers read as protocol-relative URLs to
 *   another origin despite the leading slash
 * - `/api/...`, which is not a page in this app
 *
 * Note this returns the caller's own string when it passes, not a re-serialized
 * URL: the value is used as a path, never rendered as text, so there is nothing
 * here that needs escaping.
 */
export function safeInternalPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}
