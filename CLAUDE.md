# CLAUDE.md - Frontend (Next.js)

Project memory for Claude Code. This is a **separate repo** from the backend - it talks to
it only over HTTP. Keep the "Current State" section at the bottom honest as screens get
built; this file should describe what's actually wired up, not the plan.

Full plan: `roadmap.md`. Backend auth/org model this frontend must match: `auth.md`
(both copied into `docs/` in this repo - keep them in sync if the backend docs change).

---

## How this repo gets built

**Screens are built incrementally, tied to backend endpoints being ready - not all at
once.** Before building any screen, check with the backend repo's "Current State" section
to confirm the endpoint it depends on actually exists. Don't build against endpoints that
are still planned; stub with a clearly-marked mock instead if you need to work ahead.

The screen-by-endpoint tracking table below is the source of truth for "what can I build
right now."

---

## Tech Stack

- Next.js (App Router), TypeScript
- Tailwind CSS
- Data fetching: React Query (matches prior production experience, and this app has enough
  async state - org switching, chat streaming, search - to benefit from it)
- Auth token storage: **localStorage**, holding a *pair* - the backend returns
  `{ accessToken, refreshToken, expiresIn, user }` in the response body and sets no cookie.
  All token access goes through `lib/auth.ts`; nothing else reads storage directly, so
  moving the refresh token to an httpOnly cookie later touches one file. Known trade-off:
  localStorage is XSS-readable in a way a cookie isn't, and the 30-day refresh token is a
  bigger prize than the old 7-day access token was.
- Testing: Playwright, UI-level only (backend repo already covers the API contract itself)
- Design workflow: Impeccable (`npx impeccable install`) - see "Design workflow" section below

---

## The one thing to internalize before building any screen

**Role and access are per-organization, not global - and the token carries no
organization context.** (See `auth.md` for the full backend reasoning.) Concretely:

- There is no single "user role" to read off the token or a global store. The current
  user's role is always **for the currently selected organization**, re-fetched or derived
  from `GET /auth/me`.
- Every org-scoped screen needs the `orgId` in its route (e.g. `/orgs/[orgId]/documents`),
  matching how the backend expects `:orgId` in the URL - don't invent a global "current
  org" that lives only in frontend state without it also being in the URL, or refreshing
  the page loses context.
- Switching orgs is a navigation, not a silent state mutation - going from Acme to Globex
  means going to a different `orgId` route, which naturally re-triggers the right
  org-scoped data fetches.

## Auth flow the frontend must support (from `auth.md`)

- **Signup collects identity only - there is no `orgName` field.** The backend creates an
  organization named after the user and exposes `PATCH /orgs/:orgId` to rename it. This is
  not a preference: `ValidationPipe` runs with `forbidNonWhitelisted`, so sending `orgName`
  is a **400**, not a silent ignore. Founders name their workspace at `/welcome`, right
  after signup.
- **Sign up, with invite token** → creates a user + joins the inviting org only, creating
  no org of their own. Same fields; only the copy and the destination differ.
- **Existing user accepts an invite** → authenticated, `POST /orgs/invitations/accept`.
  There is also `GET /orgs/invitations/mine` + `POST /orgs/invitations/:id/accept` for the
  case where someone signed up (or used Google) without the token - neither has a screen yet.
- **`GET /auth/me`** is how the frontend discovers what a user can act on - call it after
  login and after accepting an invite, and use it to populate the org switcher.
- **No password reset.** Verified absent from the backend on 2026-08-11 (no endpoint, no
  schema, no route); `auth.md` still lists it under "Not built yet". Don't build the UI
  until there is a contract to build against.

### Email verification gates part of the invitation flow

The backend added `emailVerified` (M1.9). It is not cosmetic, and the two places it bites
are both org screens:

- **`GET /orgs/invitations/mine` and `POST /orgs/invitations/:id/accept` are 403 until the
  address is confirmed.** With no token to present, the email match is the *entire*
  authorization for those two, so an unproven address would be a path into someone else's
  organization. Query them only when `emailVerified` is true (`useMyInvitations` does), and
  never let that 403 reach the global 403 → `/orgs` redirect - it isn't a membership problem.
- **The token form of accept is exempt, and *grants* verification.** Holding a token mailed
  to an address is proof of that inbox, so `/invite/[token]` works for an unverified account.
- `GET /auth/me` carries `emailVerified`. `POST /auth/verify-email` is public (the link is
  clicked from a mail client that may hold no session, often on another device); it answers
  400 identically for unknown, expired, and spent tokens, so show **one** message.
- The emailed link is `FRONTEND_URL/auth/verify-email?token=…`. **That route path is a
  contract** - renaming it breaks every link already sitting in an inbox.
- Related trap with no UI yet: linking Google to an *unverified* local account nulls its
  password, and there is no reset flow. Don't build a screen that implies otherwise.

### Two tokens - the thing most likely to break silently

The backend issues a short-lived JWT plus a rotating refresh token. The details that
actually matter when writing frontend code:

- **The access token lasts 15 minutes and cannot be revoked.** "Am I signed in?" is keyed
  on the *refresh* token (`isAuthenticated()`), never the access token - keying it on the
  short-lived half would sign people out every fifteen minutes.
- **Refresh tokens rotate, and replaying a spent one is treated as theft** - the backend
  revokes the whole session. So a concurrent refresh is not merely wasteful, it logs the
  user out. `lib/api-client.ts` guards this twice: one shared in-flight promise per tab,
  and a Web Lock across tabs. **Never call `/auth/refresh` from anywhere else.** It is
  deliberately not exported from `lib/api/auth.ts` for that reason.
- **Store the whole pair or none of it.** An access token without its refresh token is a
  session that dies silently in 15 minutes with no way to renew.
- Logout is real now: `POST /auth/logout` (this session), `POST /auth/logout-all`
  (everything, immediately, including the caller). Send the refresh token *before* clearing
  it locally, or the session survives with nothing left to kill it.

## Design workflow (Impeccable)

This repo uses [Impeccable](https://impeccable.style/docs/) for design review/refinement,
run through Claude Code slash-commands. It generates and relies on two files at the repo
root:

- **`PRODUCT.md`** - what this product is, who it's for (created via `/impeccable init`)
- **`DESIGN.md`** - the visual system: tokens, spacing, typography rules (created via
  `/impeccable document` once shadcn/Tailwind conventions are established)

**These two files are the source of truth for visual/design decisions - this CLAUDE.md
stays focused on architecture and data flow, not colors/spacing/tone.** Don't duplicate
design-system details here; if `DESIGN.md` and this file ever disagree, `DESIGN.md` wins
on anything visual.

Suggested per-screen flow, once a screen has real content (not before - running this on an
empty skeleton page just churns for no reason):

1. Build the screen functionally first (data flowing, actions working)
2. `/impeccable critique` - design review with scoring before you consider it "done"
3. `/impeccable polish` - refinement pass
4. `/impeccable harden` - catches edge cases: empty states, loading states, i18n-readiness,
   overflow - worth running on every screen, not just the pretty ones, since empty/error
   states are exactly what a live demo is likely to hit
5. `/impeccable audit` - technical quality check (P0–P3 severity) if something feels off

Run `/impeccable init` once, early - before building the first real screen - so
`PRODUCT.md`/`DESIGN.md` exist to keep every subsequent screen visually consistent instead
of drifting as you build incrementally.

## Folder structure (skeleton)

```
app/
  (auth)/
    login/page.tsx
    signup/page.tsx              # handles both orgName and invitationToken cases
    invite/[token]/page.tsx      # accept-invite landing page for existing users
  orgs/
    page.tsx                     # org switcher / "choose or create an org"
    new/page.tsx                 # create additional org (existing user, POST /orgs)
    [orgId]/
      layout.tsx                 # resolves orgId, fetches membership/role for guards
      documents/
        page.tsx                 # list
        [docId]/page.tsx         # view/edit
        new/page.tsx
      search/page.tsx
      chat/
        page.tsx                 # session list
        [sessionId]/page.tsx     # streaming chat UI
      members/page.tsx           # invite, role management (Owner/Admin only)
lib/
  api-client.ts                  # typed fetch wrapper, base URL from env
  auth.ts                        # token storage helpers
  hooks/                         # useCurrentUser, useOrgMembership, etc.
components/
  ui/                            # shared primitives
```

This is a skeleton - create folders as you actually build the screen, don't scaffold empty
pages far ahead of the backend being ready.

## Environment variables

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID=
```

`.env.example` is committed; `.env.local` holds the real values and is gitignored. Note the
base URL includes the backend's `/api/v1` global prefix - `lib/api-client.ts` appends bare
paths like `/auth/me` to it.

`NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID` is optional: the OAuth exchange happens entirely on the
backend (it holds the client secret), so the frontend only needs to link to
`GET /auth/google`. Use `apiUrl()` from `lib/api-client.ts` for that - it must be a real
navigation, not a fetch, because it ends in a redirect to Google.

## Commands

```
npm run dev          # dev server on port 3001 - NOT 3000, the backend has that
npm run build        # production build
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run test:e2e     # Playwright (starts/reuses the dev server itself)
npm run test:e2e:ui  # Playwright in UI mode
```

**Ports: backend 3000, frontend 3001.** Both default to 3000, so the dev/start scripts pin
the frontend to 3001 and `playwright.config.ts` matches. Changing one means changing all
three.

This is **Next.js 16** (App Router, Turbopack, React 19). Its conventions differ from
earlier versions in ways worth checking before writing route code - `params` and
`searchParams` are async, `PageProps<'/route'>` / `LayoutProps<'/route'>` are global types
needing no import, and `middleware.ts` is now `proxy.ts`. Version-matched docs ship in
`node_modules/next/dist/docs/`; read those rather than relying on recall. `AGENTS.md` at the
repo root says the same thing and is regenerated by `next dev` - leave it alone.

## Screen-by-endpoint tracking

Update the ✅/⬜ as the backend actually ships each endpoint (check the backend repo's
Current State, don't assume). Build the matching screen only once its row is ✅.

Verified against the backend source on 2026-08-16 (M5.1 added invitation withdrawal and made
member removal a cascade; the org-side invitation list was reshaped - see Current State).

| Screen | Depends on backend endpoint | Backend ready? | Screen built? |
|---|---|---|---|
| Signup (identity, ± invite) | `POST /auth/signup` | ✅ | ✅ |
| Login | `POST /auth/login` | ✅ | ✅ |
| Google OAuth | OAuth strategy | ✅ | ✅ |
| Silent token refresh | `POST /auth/refresh` | ✅ | ✅ (in `api-client`) |
| Sign out / everywhere | `POST /auth/logout`, `/auth/logout-all` | ✅ | ✅ |
| Session list / revoke device | `GET /auth/sessions`, `DELETE /auth/sessions/:id` | ✅ | ✅ |
| Confirm email address | `POST /auth/verify-email` | ✅ | ✅ (`/auth/verify-email`) |
| Resend confirmation link | `POST /auth/verify-email/resend` | ✅ | ✅ (banner) |
| Name your workspace | `PATCH /orgs/:orgId` | ✅ | ✅ (`/welcome`) |
| Org switcher / `/auth/me` | `GET /auth/me`, `GET /orgs` | ✅ | ✅ (`/orgs`) |
| Create org | `POST /orgs` | ✅ | ✅ (`/orgs/new`) |
| Org settings (rename) | `PATCH /orgs/:orgId` | ✅ | ✅ (`/orgs/[orgId]/settings`) |
| Invite member | `POST /orgs/:id/invitations` | ✅ | ✅ |
| Pending invitations (org side) | `GET /orgs/:orgId/invitations` | ✅ | ✅ |
| Accept invite by token | `POST /orgs/invitations/accept` | ✅ | ✅ (`/invite/[token]`) |
| Pending invitations for me | `GET /orgs/invitations/mine` | ✅ | ✅ (needs verified email) |
| Accept invite by id | `POST /orgs/invitations/:id/accept` | ✅ | ✅ (needs verified email) |
| Member list / remove / role change | `GET/DELETE/PATCH /orgs/:orgId/members...` | ✅ | ✅ |
| Delete organization | `DELETE /orgs/:orgId` | ✅ | ⬜ **deliberately deferred** |
| Withdraw an invitation | `DELETE /orgs/:orgId/invitations/:id` | ✅ (M5.1) | ✅ |
| Re-send an invitation | - | ❌ **not in backend** | ⬜ (withdraw + invite again) |
| Password reset | - | ❌ **not in backend** | ⬜ |
| Document list/CRUD | documents endpoints (M2) | ✅ | ✅ |
| Indexing state on a document | `embeddingStatus` on the document DTOs (M3) | ✅ | ✅ (polled) |
| Inspect a document's chunks | `GET /orgs/:orgId/documents/:id/chunks` | ✅ | ✅ (disclosure) |
| Re-index a document | `POST /orgs/:orgId/documents/:id/reembed` | ✅ | ✅ |
| Search | `GET /orgs/:orgId/search` (M4) | ✅ | ✅ (`/orgs/[orgId]/search`) |
| Chat session list / CRUD | `GET/POST/PATCH/DELETE /orgs/:orgId/chat/sessions...` | ✅ | ✅ |
| Chat (streaming answer) | `POST .../chat/sessions/:id/messages` (SSE, M5) | ✅ | ✅ (`/orgs/[orgId]/chat`) |

**CORS is no longer a blocker.** `app.enableCors()` was added to the backend's `main.ts`
(2026-08-09), driven by a `CORS_ORIGINS` env var that defaults to `http://localhost:3001`.
The allowlist is explicit rather than `origin: true` - the access token comes back in the
response body, so a permissive origin would let any site read authenticated responses.
If the frontend ever moves off :3001, set `CORS_ORIGINS` in the backend's `.env`.

## Conventions

- Every data-fetching hook takes `orgId` explicitly as an argument - never pull it from a
  module-level "current org" variable, for the same reason the backend won't trust an
  implicit org context.
- Handle `403` from `OrgMembershipGuard`-protected routes by redirecting to `/orgs` (user
  tried to access an org they're not in), and `401` by redirecting to `/login`.
- Role-based UI (e.g. hiding "invite member" from MEMBER role) is a convenience, not
  security - the backend enforces the real check. Don't skip backend validation because
  the button was hidden.

## Testing conventions

- Playwright specs live in `test/e2e/`, one spec per screen area, written once that screen
  is actually built (not ahead of time)
- Mock API responses for UI-only tests where you're testing rendering/interaction, not the
  real integration; use a real running backend for at least one full happy-path spec per
  major flow (signup → org → invite → accept, as an example)

## What NOT to do

- Don't build a login/signup UI assuming a token shape or storage mechanism until it's
  confirmed against the actual backend response - check `auth.md` again if backend changes
  how it issues tokens
- Don't build password reset UI - still no endpoint as of 2026-08-11, see `auth.md`'s
  "Not built yet". Ask for the contract before building it
- Don't call `POST /auth/refresh` outside `lib/api-client.ts`, and don't add an org-name
  field to signup. Both are explained above; both fail in ways that look like something else
- Don't query `GET /orgs/invitations/mine` without checking `emailVerified` first, and don't
  let its 403 fall through to the global 403 → `/orgs` redirect
- Don't rename `/auth/verify-email` or `/invite/[token]` - both are URLs already sitting in
  someone's inbox
- Don't poll a `FAILED` document, and don't add a poll without a give-up. Both are request
  loops waiting for something that has already decided not to happen - see `lib/embedding.ts`
- Don't wire up `DELETE /orgs/:orgId` until there's data whose loss would be worth confirming
- Don't prepend the `POST .../invitations` response into the pending list, and don't merge
  `Invitation` with `OrgInvitation`. The list has its own shape (`invitedBy` expanded,
  `expired` computed server-side); constructing a row from the POST means inventing both
- Don't offer a copy-link on an `expired: true` invitation - the token no longer redeems, so
  it's a dead credential that only fails once the recipient has already clicked it
- Don't describe removing a member as revoking access. It also deletes their chat sessions in
  that org and withdraws invitations they sent; the confirm dialog has to say so before the fact
- Don't call `/chat/sessions/:id/messages` with plain `fetch`, and don't move the turn
  state into a chat page. The first loses token refresh on the app's costliest request;
  the second aborts a running answer on the navigation that every first question makes
- Don't treat a 200 from the ask endpoint as success, don't render a citation's `score`,
  and don't let a chat 404 redirect anywhere - all three are explained above
- Don't build screens for anything in the backend roadmap's "out of scope" list (billing,
  file upload, integrations, per-document permissions)

## Current State

_(Update as screens get built - this should always match the tracking table above.)_

- [x] Impeccable installed (`.claude/skills/impeccable/`). `/impeccable init` run -
      `PRODUCT.md` exists at the repo root and is the source of truth for product facts
      (users, purpose, positioning, constraints, accessibility bar). `DESIGN.md` does
      **not** exist yet - but the precondition for writing it is now met: the auth screens
      established the visual world (tokens in `app/globals.css`, primitives in
      `components/ui/`). Run `/impeccable document` to capture it before the next screen
      drifts from it. `.impeccable/live/config.json` configures `/impeccable live`
      (no CSP in this project, nothing was patched). Its install also added PostToolUse/Stop
      hooks to `.claude/settings.local.json`; move that `hooks` block to
      `.claude/settings.json` if the whole repo should get them.
- [x] Project skeleton (Next.js boots, hits backend health check)
  - `create-next-app` at the repo root - no nested folder. Next.js 16.3, React 19.2,
    TypeScript, Tailwind v4, ESLint. App Router, no `src/` dir, `@/*` import alias.
  - `lib/api-client.ts` - typed fetch wrapper. Every failure becomes an `ApiError` carrying
    the HTTP status (transport/CORS failures get status 0), so callers act on 401/403
    without parsing messages. `apiUrl()` for links the browser must navigate to.
  - `lib/auth.ts` - localStorage token helpers, plus `onTokenChange` (fires across tabs).
    `clearToken` is local-only: there is no revocation endpoint, so it stops this browser
    sending the token without invalidating it server-side.
  - `lib/api-types.ts` - hand-written mirrors of the backend DTOs, each annotated with the
    backend file it came from. Swappable for types generated from `/docs-json` later.
  - `app/providers.tsx` - React Query provider. The 401→`/login` and 403→`/orgs` redirects
    from Conventions live here once, in `QueryCache`/`MutationCache` `onError`, so no screen
    reimplements them. 4xx is never retried (retrying a 401 races the redirect).
  - `lib/hooks/` - `useCurrentUser` (`GET /auth/me`), `useMyOrgs`, `useOrgMembership(orgId)`.
    All take `orgId` explicitly; all are disabled when no token is stored.
  - `app/page.tsx` - **was** the placeholder health-check page; **replaced 2026-08-15** by the
    entry fork (see its own bullet at the end of this list). The health check moved back to
    where it belongs: `npm run dev` plus the backend's own `/health`.
  - Playwright wired up (`playwright.config.ts`, chromium installed). Its one spec,
    `test/e2e/skeleton.spec.ts`, went with the page it asserted - replaced by
    `test/e2e/entry.spec.ts`.
  - `next.config.ts` pins `turbopack.root` to this repo; without it Turbopack walks up to an
    unrelated `package-lock.json` on this machine and warns.
  - Verified: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e` all
    green, and the health check rendered `{"status":"ok"}` against the running backend.
  - `docs/auth.md` and `docs/roadmap.md` copied from the backend repo - re-copy if they change.
- [x] Auth screens - `/login`, `/signup` (both modes), `/auth/callback`
  - **Two backend changes were needed and made** (sibling repo, both verified by its build
    and lint): `app.enableCors()` in `main.ts`, and `GET /auth/google/callback` now
    *redirects* to `FRONTEND_URL/auth/callback#accessToken=…` instead of returning JSON,
    which previously dead-ended the user on a raw token at the API origin. New backend env
    vars: `CORS_ORIGINS`, `FRONTEND_URL` (both optional, both default to localhost:3001).
  - **The modularity rule this code follows:** every screen is a pure view component plus a
    hook that holds all of its behaviour. `lib/hooks/use-login-form.ts` and
    `use-signup-form.ts` own validation, submit, error mapping, and focus management and
    contain no JSX; `components/auth/login-form.tsx` and `signup-form.tsx` take that model
    as a prop and contain no logic. Keep new screens on this split.
  - `lib/validation/auth.ts` - zod mirrors of the signup/login DTOs, including bcrypt's
    72-**byte** password cap. `toSignupPayload` is the one place the `orgName` /
    `invitationToken` mutual exclusion is enforced.
  - `lib/auth-errors.ts` - status → user-facing copy. 401 on login is deliberately vague
    about which half was wrong, matching the backend's own effort not to leak account
    existence. Transport failures (status 0) get their own "can't reach the server" message.
  - `lib/hooks/use-establish-session.ts` - the single post-auth path (store token → clear
    the query cache → navigate). Password login, signup, and the OAuth callback all call it.
  - `app/providers.tsx` gained `meta: { skipAuthRedirect: true }`. The auth mutations set
    it, because a 401 from `/auth/login` means "wrong password" and a 403 from
    `/auth/signup` means "that invitation is for another email" - neither should trigger
    the global session redirects.
  - **Google is hidden on the invite path on purpose.** `AuthService.validateOAuthUser`
    unconditionally creates a *new* org for a new user and ignores invitation tokens, so an
    invited person using it would land in an org of their own with the invitation still
    pending. Don't "fix" this by showing the button.
  - Design tokens live in `app/globals.css`: one light palette, swapped under
    `prefers-color-scheme: dark`. **System theme only - no toggle, no `data-theme`, no
    stored preference.** Text pairs are verified ≥4.5:1 and control boundaries ≥3:1 in both
    presentations; `--border` is decorative and does *not* meet 3:1, so anything whose edge
    is the sole indicator of a control uses `--control`.
  - `components/ui/` - hand-owned shadcn-style primitives (`button`, `input`, `label`,
    `field`, `alert`) on `radix-ui` + `cva`. `Field` owns all id/aria wiring via a
    render-prop; the required asterisk sits *outside* `<Label>` so it stays out of the
    control's accessible name.
  - Verified: `npm run typecheck`, `npm run lint`, `npm run build` green; 40 Playwright
    specs pass (`login`, `signup`, `token-refresh`, `sessions`, mocks in `test/e2e/support/`).
    Screens checked by hand in light and dark, desktop and mobile.
- [x] **Refresh tokens, sessions, and real logout** (2026-08-11) - the backend replaced the
      single 7-day token with a 15-minute JWT + rotating 30-day refresh token, added session
      management, and dropped `orgName` from signup. What that turned into here:
  - `lib/auth.ts` stores a *pair* plus a derived `expiresAt` (from `expiresIn`, not by
    decoding the JWT - the server already told us). Reads and writes go together; a partial
    pair is rejected as "no session".
  - `lib/api-client.ts` owns refreshing: proactive when the token is inside a 60s skew
    window, reactive once on a 401, single-flight via an in-page promise **and** a Web Lock
    so two tabs can't both spend the same rotating token. A failed refresh throws 401
    rather than sending the request anonymously - an anonymous call to a public route would
    *succeed* and hide that the user was logged out.
  - `/settings/sessions` - device list with `current` marked, per-device revoke
    (optimistic), and a confirmed "sign out everywhere". `lib/device-label.ts` turns a raw
    User-Agent into "Chrome on macOS" and falls back to the raw string rather than
    inventing "Unknown device".
  - `/welcome` - names the auto-created org via `PATCH /orgs/:orgId`. Skippable; nothing
    downstream depends on it.
  - `lib/format-time.ts` pins `Intl` to `"en"` to match `<html lang>`. Left as the OS
    locale it produced German timestamps inside an English page - a real a11y fault, not
    just a cosmetic one. That constant is the single place real i18n would change.
  - **Do not add an org-name field to signup.** `forbidNonWhitelisted` makes it a 400.
- [x] **Email verification** (2026-08-11) - `/auth/verify-email` plus a resend banner across
      the signed-in shell. See "Email verification gates part of the invitation flow" above
      for why this had to land before the invitation screens rather than after.
  - `lib/hooks/use-verify-email.ts` uses **plain state and a bare promise, not
    `useMutation`** - and that is load-bearing. The token is single-use, so the POST is
    ref-guarded to fire once; React then tears an effect down and remounts it in
    development, and React Query detaches a mutation observer when its subscription goes,
    so the response arrived at nothing and the screen sat on "Confirming…" forever. A
    one-shot side effect is not cached server state. It still invalidates the two *queries*
    that genuinely change.
  - `useResendVerification` mirrors the server's 60s cooldown client-side so an ordinary
    second click doesn't earn a 400. The server's copy is still the real one - a link sent
    at signup, or from another tab, is invisible here - so the 400 keeps real copy.
  - `lib/hooks/use-is-authenticated.ts` - `useSyncExternalStore` over `onTokenChange`, for
    when "is anyone signed in" has to be *rendered* rather than checked in an effect.
    Reading localStorage during render hydrates one tree and paints another.
- [x] **Org switcher + creation** (2026-08-11) - `org-landing-stub.tsx` is deleted.
  - `/orgs` - org list with per-org role, invitations addressed to you (accept by id), and
    an explicit "invitations are hidden until you confirm your email" state rather than a
    blank space. `/orgs/new` creates an additional org.
  - `app/orgs/[orgId]/layout.tsx` + `components/app/app-shell.tsx` - the frame every
    org-scoped screen hangs off, and where documents/search/chat will slot in. The switcher
    renders each org as a `<Link>` to `/orgs/<id>`: **switching is a navigation, never a
    state mutation.** It lands on the org's overview and deliberately does *not* carry the
    path tail across - half the paths worth carrying contain ids belonging to the org being
    left.
  - `OrgMembershipGate` bounces a non-member to `/orgs`. It treats `isMember === undefined`
    (i.e. `/auth/me` still in flight) as unknown, not as "no" - bouncing on unknown ejects
    real members on every cold load. It is convenience; `OrgMembershipGuard` is the check.
  - `/orgs/[orgId]/settings` renames the org. `DELETE /orgs/:orgId` exists and is
    **deliberately not wired up** - it cascades to documents and chat sessions, and there
    is nothing yet for it to destroy.
- [x] **Invite/member management** (2026-08-11) - `/orgs/[orgId]/members` and `/invite/[token]`.
  - The member list is readable by every member; only the *actions* are role-gated. Role
    changes are OWNER-only and OWNER is never assignable (no transfer endpoint), so an
    owner's row has no role menu at all. The last-owner rule is **not** mirrored client-side
    - it depends on a count the row can't see, and the backend's 400 carries the better
    sentence.
  - **The invite response is the delivery mechanism.** No mailer exists, so
    `POST /orgs/:id/invitations` returns the token and the UI has to put a copyable link in
    front of the inviter. It appears twice on purpose: in the just-invited panel and in the
    pending list, so dismissing one doesn't strand an invitation nobody can send.
    (Withdrawal landed later, in M5.1 - see that entry. There is still no *re-send*.)
  - `/invite/[token]` is the single URL an invitation is handed out as (`lib/invite-link.ts`),
    because the sender can't know whether the recipient already has an account. Accepting is
    an explicit click, not an on-load effect - a link that joins an org on arrival is one a
    mail scanner can trigger. Signed out it offers both routes in; the sign-in route carries
    `?next=`, validated by `lib/safe-redirect.ts` (an unchecked redirect target on a login
    page is a phishing hop).
  - `lib/org-errors.ts` - org-endpoint copy, sharing `AuthErrorMessage` and the three
    generic answers with `auth-errors.ts`. Several cases pass the backend's own message
    through; where they don't, it's because one status covers two causes (403 = wrong role
    *or* unconfirmed email).
  - Verified: `npm run typecheck`, `npm run lint`, `npm run build` green; **72 Playwright
    specs pass** (up from 40) - new `verify-email`, `orgs`, `members`, `invite` specs, with
    fixtures in `test/e2e/support/orgs.ts`. Note for writing more: `getByText("Bob")` is a
    *case-insensitive substring* match and also hits `bob@example.com`; and Playwright's
    `**/api/v1/orgs` does not match `/orgs/<id>/members`, while `**/api/v1/orgs/**` does not
    match the bare list.
- [x] **Embedding pipeline, frontend side** (M3, 2026-08-14) - indexing is a state the
      product now shows and acts on, rather than a column nobody rendered.
  - **The whole design follows from one backend fact: indexing is asynchronous with no
    push channel.** A save queues a BullMQ job, a worker embeds a second or two later, and
    the browser is told nothing. So `lib/embedding.ts` owns two things: the copy for each
    state (shared, so the list badge and the document panel can't drift into two
    vocabularies for one fact) and the **poll schedule**.
  - `lib/hooks/use-embedding-poll.ts` + `refetchInterval` on `useDocument`,
    `useDocumentList` and `useDocumentChunks`. Polling is keyed on the *status*: only
    `PENDING`/`PROCESSING` are in flight. **`FAILED` is terminal** - the backend's
    reconciler explicitly never retries it - so polling it would be an infinite loop
    waiting for something that has decided not to happen.
  - **The poll gives up after 5 minutes, and that is not a nicety.** The backend splits
    producer from consumer with `EMBEDDING_WORKER_ENABLED`, so a deployment can legitimately
    run with no worker at all, in which case `PENDING` is permanent. The panel keeps a
    "Check again" button for exactly that case.
  - The list is on a **slower** schedule than the detail. Both poll at once while a document
    you have open is indexing, the backend throttles at 100 req/min, and a list refetch is
    one request *per page loaded so far* rather than one request.
  - `components/documents/indexing-panel.tsx` - the state, and a disclosure showing the exact
    text of each chunk. **The chunk request only fires when the disclosure is opened**: the
    response carries the full text of every chunk, and a maximum-length document is a couple
    of hundred of them. Chunk text is rendered as **text, never markdown** - the point is the
    string that became a vector, prefix and syntax included, and it keeps this off the
    unsanitized-markdown path.
  - `EmbeddingStatusBadge` **renders nothing for `READY`.** Once the pipeline works that is
    every row, and a badge on every row is what trains people to ignore the one that matters.
    The document's own page shows the full state, so the badge was dropped from its byline -
    two places reporting one fact is how they end up disagreeing.
  - `SHOW_EMBEDDING_STATUS` is **deleted**, not set to `true`. A switch with one reachable
    position is a comment pretending to be code.
  - `useReembedDocument` writes `PENDING` into the document and chunk caches from the 202.
    That patch is load-bearing rather than cosmetic - the poll keys off exactly that field,
    so without it the queued work lands invisibly. It is the one non-optimistic-rule
    exception in `use-document-mutations.ts`, and it holds because the 202 invents nothing.
  - Copy decisions: a **`FAILED` document is not a broken document** - the save succeeded,
    everyone can read it, only the index is missing. And **409 on re-embed is not an error**;
    it means a worker is already on it. Nothing in the panel links to search: indexing is
    true today, the screen that *uses* the index is M4.
  - E2E fixture default flipped to `embeddingStatus: "READY"` - any other value makes the
    screen poll for the whole of every unrelated spec.
  - Verified: `npm run typecheck`, `npm run lint`, `npm run build` green; **123 Playwright
    specs pass** (up from 111) - new `test/e2e/embedding.spec.ts`, including a real
    PENDING→PROCESSING→READY transition driven only by the poll, and a no-poll assertion on
    a settled document.
- [x] Document screens
- [x] Search screen (2026-08-14) - `/orgs/[orgId]/search`, against M4's endpoint
  - **Searching is submitted, not debounced**, which is the opposite of the title filter two
    files away and the decision the rest of the screen follows from. A prefix is a useful
    *substring* query - "onb" narrows towards "onboarding" - but it is not a useful *semantic*
    one: "how do I get reim" embeds to whatever a truncated word means, which is nothing in
    particular. Debouncing would spend paid model calls, against a 30/min ceiling, answering
    questions nobody asked. A spec asserts that typing sends no request at all.
  - **The query lives in the URL** (`?q=`), same reasoning as `orgId` being in the route: a
    search is a place you can be, so it survives a refresh, can be pasted to a colleague, and
    puts Back in charge of returning to the previous one. The input follows the URL by
    adjusting state *during render* (React's documented "you might not need an effect"
    pattern) - an effect here paints one stale frame and the lint rule rejects it.
  - **A 503 is never rendered as "nothing matched."** This is the screen's sharpest failure
    mode: search is the one read that depends on a third party being up, since the query must
    be embedded remotely before Postgres can rank anything. Showing the empty state would tell
    someone their org has nothing written about the thing they asked for - possibly the
    opposite of the truth, and they act on it by not looking further. Four states, not two:
    idle, searching, nothing matched, could not search.
  - **The similarity score is fetched and never displayed.** Not as a number, not as a
    percentage, not as a bar. The backend measured a *correct* top hit at 0.5738 and a *wrong*
    runner-up in a different query at 0.5772 - the numbers interleave across queries, so any
    rendering attaches a confidence the value does not carry. Ordering is the signal; a spec
    asserts the number never reaches the DOM.
  - **No pagination, and no "load more" to build.** `nextCursor` is always `null` by design -
    past the vector index's candidate list the ranking stops meaning anything. `useSearch` is
    a plain `useQuery` with `staleTime: Infinity` and no polling: the same question has the
    same answer until the corpus changes, and asking again costs money, so a focus refetch
    would bill switching applications.
  - `lib/chunk-snippet.ts` splits the `Handbook › Payroll` breadcrumb out of the chunk text.
    The backend has no `headingPath` field on purpose - stored content is exactly what was
    embedded - so this is a heuristic keyed on the ` › ` separator, deliberately biased to
    fail by leaving a single-level heading in the snippet rather than by moving real content
    out of it.
  - Rail gained a **Search** entry, on the existing rule that only shipped endpoints appear.
    Still **no global search box in the top bar**: it would sit beside the org switcher
    looking like it searched across organizations, which it cannot - every search names one
    org. The document list's "no title matches" state now links here.
  - Verified: `npm run lint`, `npm run build`, `npx tsc --noEmit` clean; **135 Playwright specs
    pass** (up from 123) - new `test/e2e/search.spec.ts` plus `support/search.ts`.
  - Caveat worth remembering: `npm run build` writes the same `.next/` the dev server owns, so
    running it while `npm run dev` is up destabilises the server Playwright reuses. Build, or
    run the suite - not both at once.
- [x] Chat screen (2026-08-15) - `/orgs/[orgId]/chat` and `/chat/[sessionId]`, against M5
  - **Everything on this screen follows from the transport.** The answer arrives as
    server-sent events over a **POST**, so `EventSource` is unusable - it is GET-only,
    carries no body and no headers, so it can send neither the question nor the bearer
    token. `lib/sse.ts` parses the frames off `fetch`'s `ReadableStream` instead, and
    `apiStream()` in `lib/api-client.ts` is how it gets there: **the refresh logic stays
    in that one file**, which matters more here than anywhere, since a chat turn is the
    most expensive request the API serves and spending it on a 401 is the worst round
    trip in the product. What is genuinely lost is `EventSource`'s auto-reconnect -
    correctly, since reconnecting would re-ask a question already paid for.
  - **Two error channels, and which one fires depends only on whether the headers were
    flushed.** Session ownership, the turn cap, the rate limit and validation are all
    checked before the first byte and arrive as ordinary JSON with a real status. Once
    tokens start, the status line is spent, so a failure can only come back as a
    terminal `error` event *inside* a 200. `askQuestion` re-raises both as one
    `ApiError` so `lib/chat-errors.ts` needs a single mapping. **A 200 is not success**
    - a stream can carry a 503, and a client that ignored the event would render half
    an answer that simply stops, indistinguishable from the model finishing.
  - **The turn state lives in the chat *layout*, not in either page** (`ChatTurnProvider`
    + `use-chat-turn.ts`), and that is load-bearing rather than tidy. A first question
    has to create a session before it can be asked, so the ask starts on `/chat` and the
    answer belongs to `/chat/[sessionId]`; state owned by a page would be unmounted by
    that navigation, aborting the fetch and discarding an answer the backend was already
    generating and charging for. The same property means switching conversations
    mid-answer no longer throws it away.
  - **A session is created by the first question, never by a button.** A "New chat"
    button produces one empty session per abandoned intention, permanently, in a sidebar.
  - **`done` is written straight into the transcript cache** - the same exception as the
    re-embed patch, holding for the same reason: both message ids, the content and the
    citations are server-assigned and already committed, so it records a fact rather
    than predicting one. Guarded against the one race that would delete a visible
    answer: a transcript read issued *before* the turn was committed is cancelled first,
    and a missing cache entry invalidates rather than being constructed from one turn.
  - **A failed turn changed nothing, and the copy says so.** The backend commits both
    messages, the turn count and `updatedAt` in one transaction *after* the stream ends,
    so there is no half-turn to clean up and "Ask again" is safe. Without that sentence
    the natural reading of a broken-off answer is that the conversation is now damaged.
  - **404 must not reach the global 403 → `/orgs` redirect, and cannot** - sessions are
    private to their creator, so a colleague's session id is a *404* by design (a 403
    would confirm it exists). Nothing here opts out of the redirects: chat's only 403 is
    a genuine membership failure. A spec asserts the 404 stays on the conversation's URL.
  - **The similarity score is fetched and never rendered**, exactly as in search - M5
    produced the sharpest case yet, a correctly *refused* question scoring 0.6190 above
    a correctly *answered* one's 0.5732. Citations are shown in full instead, and they
    are not optional chrome: with no threshold anywhere in the pipeline, the reader is
    the only party who can judge the answer, and only with the sources in front of them.
  - Both message roles render through `<Markdown>` - the app's only text-to-DOM path,
    safe by construction. Model output is no more trusted than a document body.
  - `turnLimit` (200) comes off the DTO so the composer disappears *before* a question
    is typed into a conversation that would answer 409. Ask is 10/min, the tightest
    limit in the API; the composer is submit-only, and a spec proves typing sends nothing.
  - Rail gained **Chat**, next to Search - the two ways of asking one corpus a question.
    The org overview's "search and chat aren't built yet" note is deleted and both are
    rows now; it had been stale since M4.
  - Verified: `npx tsc --noEmit` and `npm run lint` clean; **146 Playwright specs pass**
    (up from 135) - new `test/e2e/chat.spec.ts` and `support/chat.ts`. Note for adding
    more: `getByRole("alert")` is *always* two elements, because Next renders an empty
    route announcer with that role - filter it. And run the suite with `--workers=2`
    against a dev server you did not start: the default worker count stampedes it and
    every `page.goto` times out, which looks exactly like a broken app and is not one.
  - **Not run: `npm run build`.** A dev server was live throughout, and building writes
    the same `.next/` it owns - the caveat already recorded under the search screen.
- [x] **`/` is a fork, and the list panes were widened** (2026-08-15)
  - `app/page.tsx` no longer renders the skeleton's health check. It sends a signed-in
    visitor to `/orgs` and everyone else to `/login`, via `lib/hooks/use-entry-redirect.ts`
    - the mirror of `use-redirect-if-authenticated`, which already bounced the other way.
  - **That decision cannot be made on the server, so don't move it there.** The session is
    in localStorage, so neither a server `redirect()` nor a rule in `proxy.ts` can see it;
    both would have to assume "signed out", and a signed-in visitor would watch a sign-in
    form paint before being thrown off it. `/` therefore renders **nothing** while it
    decides - a blank frame asserts nothing false, a login form does - and `replace`s
    rather than `push`es, so Back from `/login` leaves rather than bouncing forward again.
    The only markup on the route is a `<noscript>` with two links, because this is the URL
    people type and without JS it would otherwise be a dead page.
  - The document and chat list panes were **cramped for one measurable reason**:
    `html { font-size: 14px }` (Fluent's density base) makes a Tailwind spacing unit
    **3.5px, not 4px**, so `md:w-72` was 252px and `md:w-80` was 280px against the ~320px
    those panes are modelled on. Both are now `md:w-80 lg:w-92` (322px at `lg`), row
    padding `px-3 py-3`, `space-y-0.5` between rows so the list reads as items rather than
    one stripe of text, pane title at `text-title-2`, and the document filter row at `h-9`.
    **Keep the two panes identical** - they are the same furniture in the same slot, and a
    width that changes as you move between sections reads as the layout shifting.
  - Verified: `npx tsc --noEmit` and `npm run lint` clean; **148 Playwright specs pass**
    (up from 146) - `test/e2e/skeleton.spec.ts` deleted with the page it asserted, replaced
    by `test/e2e/entry.spec.ts`. `npm run build` not run: dev server live, same caveat.
- [x] **Invitation withdrawal + the removal cascade** (M5.1, 2026-08-16) - the members screen
      caught up with a backend that stopped leaving things behind.
  - **`GET /orgs/:orgId/invitations` is a different shape now, and it has its own type.**
    `OrgInvitation` (expanded `invitedBy`, server-computed `expired`, no `orgId`/
    `invitedById`/`acceptedAt`) sits beside `Invitation`, which is still what the POST
    returns. That split is the point: `useInviteMember` used to **prepend** its POST
    response into the list cache, and it can't any more without inventing the two fields
    the server owns. It invalidates instead - a round trip nothing waits on, because the
    just-invited panel already has the link on screen.
  - **Lapsed invitations are listed and flagged, not hidden** - the backend's call, and the
    right one: "invited three weeks ago, timed out" is exactly the row an admin needs. But
    an expired row **shows no copy field**. Its token no longer redeems, so offering it
    would hand someone a dead credential that fails only after the recipient has clicked
    it. The row explains and points at withdraw-then-reinvite.
  - **Withdrawing is optimistic and has no confirmation dialog**, unlike removing a member,
    and the difference is the *failure modes* rather than the destructiveness. Nothing
    refuses a withdrawal on policy grounds, so there is no rule to explain by flickering a
    row back; and it is undone in one click by inviting the address again, which mints a
    fresh token. `AlertDialog` stays reserved for the irreversible, so people don't learn
    to click past it. Rollback is still wired for the 403 (your role changed under you).
  - **404 on withdraw is the interesting status and is not an error.** `acceptedAt: null`
    is in the backend's WHERE, so an invitation accepted in the meantime answers 404 rather
    than a misleading 204 - a 204 would tell an admin they had revoked access when they had
    changed nothing. `withdrawInvitationErrorMessage` says "they may have joined; remove
    them from the member list instead" rather than implying a fault.
  - **Removal is a cascade and the confirm dialog now says what it destroys**: the person's
    chat sessions in that org (private to them, no admin-read surface, so nobody could ever
    read them again) and any invitations they sent. Documents they wrote stay - org
    knowledge, not the author's property. Their account, refresh tokens and other orgs are
    untouched; removal is org-scoped, not a sign-out. `useRemoveMember` invalidates the
    pending list for that reason - the withdrawn invitations are rows on the same screen.
    Nothing invalidates chat: no cache here ever held someone else's sessions.
  - `DELETE .../members/:id` returns `{ chatSessionsDeleted, invitationsRevoked }`, typed as
    `RemoveMemberResult`. Deliberately not surfaced as a "3 conversations deleted" receipt -
    the dialog said it beforehand, which is when it could still change someone's mind.
  - `components/orgs/invitation-row.tsx` split out of `members-screen.tsx`, matching
    `member-row.tsx`. `docs/auth.md` re-copied from the backend (it gained a "How a
    membership ends" section).
  - Verified: `npx tsc --noEmit` and `npm run lint` clean; **152 Playwright specs pass**
    (up from 148) - four new cases in `members.spec.ts`, and `support/orgs.ts` now carries
    `orgInvitationFixture` *alongside* `invitationFixture` so a shape mismatch between the
    two endpoints can't pass unnoticed. `npm run build` not run: dev server live, same
    caveat as the search and chat screens.
- [ ] E2E test pass
- [ ] Deployed to Vercel