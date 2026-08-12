/**
 * The one URL an invitation is ever handed out as.
 *
 * `/invite/<token>` rather than `/signup?invitation=<token>`, because the person
 * sending it has no idea whether the recipient already has a Sift account — and
 * guessing wrong is a dead end either way round. That landing page decides:
 * signed in, it accepts; signed out, it offers both signing in and signing up,
 * carrying the token through either.
 *
 * Built from `window.location.origin` rather than an env var. This link is
 * generated in the browser, pasted by a human, and opened on the same
 * deployment — an environment variable would be a second source of truth that
 * can disagree with the address bar the user is looking at.
 */
export function inviteLink(token: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/invite/${token}`;
}
