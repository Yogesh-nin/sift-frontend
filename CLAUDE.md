# CLAUDE.md — Frontend (Next.js)

Project memory for Claude Code. This is a **separate repo** from the backend — it talks to
it only over HTTP. Keep the "Current State" section at the bottom honest as screens get
built; this file should describe what's actually wired up, not the plan.

Full plan: `roadmap.md`. Backend auth/org model this frontend must match: `auth.md`
(both copied into `docs/` in this repo — keep them in sync if the backend docs change).

---

## How this repo gets built

**Screens are built incrementally, tied to backend endpoints being ready — not all at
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
  async state — org switching, chat streaming, search — to benefit from it)
- Auth token storage: **localStorage**, holding a *pair* — the backend returns
  `{ accessToken, refreshToken, expiresIn, user }` in the response body and sets no cookie.
  All token access goes through `lib/auth.ts`; nothing else reads storage directly, so
  moving the refresh token to an httpOnly cookie later touches one file. Known trade-off:
  localStorage is XSS-readable in a way a cookie isn't, and the 30-day refresh token is a
  bigger prize than the old 7-day access token was.
- Testing: Playwright, UI-level only (backend repo already covers the API contract itself)
- Design workflow: Impeccable (`npx impeccable install`) — see "Design workflow" section below

---

## The one thing to internalize before building any screen

**Role and access are per-organization, not global — and the token carries no
organization context.** (See `auth.md` for the full backend reasoning.) Concretely:

- There is no single "user role" to read off the token or a global store. The current
  user's role is always **for the currently selected organization**, re-fetched or derived
  from `GET /auth/me`.
- Every org-scoped screen needs the `orgId` in its route (e.g. `/orgs/[orgId]/documents`),
  matching how the backend expects `:orgId` in the URL — don't invent a global "current
  org" that lives only in frontend state without it also being in the URL, or refreshing
  the page loses context.
- Switching orgs is a navigation, not a silent state mutation — going from Acme to Globex
  means going to a different `orgId` route, which naturally re-triggers the right
  org-scoped data fetches.

## Auth flow the frontend must support (from `auth.md`)

- **Signup collects identity only — there is no `orgName` field.** The backend creates an
  organization named after the user and exposes `PATCH /orgs/:orgId` to rename it. This is
  not a preference: `ValidationPipe` runs with `forbidNonWhitelisted`, so sending `orgName`
  is a **400**, not a silent ignore. Founders name their workspace at `/welcome`, right
  after signup.
- **Sign up, with invite token** → creates a user + joins the inviting org only, creating
  no org of their own. Same fields; only the copy and the destination differ.
- **Existing user accepts an invite** → authenticated, `POST /orgs/invitations/accept`.
  There is also `GET /orgs/invitations/mine` + `POST /orgs/invitations/:id/accept` for the
  case where someone signed up (or used Google) without the token — neither has a screen yet.
- **`GET /auth/me`** is how the frontend discovers what a user can act on — call it after
  login and after accepting an invite, and use it to populate the org switcher.
- **No password reset.** Verified absent from the backend on 2026-08-11 (no endpoint, no
  schema, no route); `auth.md` still lists it under "Not built yet". Don't build the UI
  until there is a contract to build against.

### Two tokens — the thing most likely to break silently

The backend issues a short-lived JWT plus a rotating refresh token. The details that
actually matter when writing frontend code:

- **The access token lasts 15 minutes and cannot be revoked.** "Am I signed in?" is keyed
  on the *refresh* token (`isAuthenticated()`), never the access token — keying it on the
  short-lived half would sign people out every fifteen minutes.
- **Refresh tokens rotate, and replaying a spent one is treated as theft** — the backend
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

- **`PRODUCT.md`** — what this product is, who it's for (created via `/impeccable init`)
- **`DESIGN.md`** — the visual system: tokens, spacing, typography rules (created via
  `/impeccable document` once shadcn/Tailwind conventions are established)

**These two files are the source of truth for visual/design decisions — this CLAUDE.md
stays focused on architecture and data flow, not colors/spacing/tone.** Don't duplicate
design-system details here; if `DESIGN.md` and this file ever disagree, `DESIGN.md` wins
on anything visual.

Suggested per-screen flow, once a screen has real content (not before — running this on an
empty skeleton page just churns for no reason):

1. Build the screen functionally first (data flowing, actions working)
2. `/impeccable critique` — design review with scoring before you consider it "done"
3. `/impeccable polish` — refinement pass
4. `/impeccable harden` — catches edge cases: empty states, loading states, i18n-readiness,
   overflow — worth running on every screen, not just the pretty ones, since empty/error
   states are exactly what a live demo is likely to hit
5. `/impeccable audit` — technical quality check (P0–P3 severity) if something feels off

Run `/impeccable init` once, early — before building the first real screen — so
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

This is a skeleton — create folders as you actually build the screen, don't scaffold empty
pages far ahead of the backend being ready.

## Environment variables

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID=
```

`.env.example` is committed; `.env.local` holds the real values and is gitignored. Note the
base URL includes the backend's `/api/v1` global prefix — `lib/api-client.ts` appends bare
paths like `/auth/me` to it.

`NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID` is optional: the OAuth exchange happens entirely on the
backend (it holds the client secret), so the frontend only needs to link to
`GET /auth/google`. Use `apiUrl()` from `lib/api-client.ts` for that — it must be a real
navigation, not a fetch, because it ends in a redirect to Google.

## Commands

```
npm run dev          # dev server on port 3001 — NOT 3000, the backend has that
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
earlier versions in ways worth checking before writing route code — `params` and
`searchParams` are async, `PageProps<'/route'>` / `LayoutProps<'/route'>` are global types
needing no import, and `middleware.ts` is now `proxy.ts`. Version-matched docs ship in
`node_modules/next/dist/docs/`; read those rather than relying on recall. `AGENTS.md` at the
repo root says the same thing and is regenerated by `next dev` — leave it alone.

## Screen-by-endpoint tracking

Update the ✅/⬜ as the backend actually ships each endpoint (check the backend repo's
Current State, don't assume). Build the matching screen only once its row is ✅.

Verified against the backend source on 2026-08-11 (auth gained refresh tokens, sessions,
and real logout; signup dropped `orgName`; M2 onward not started).

| Screen | Depends on backend endpoint | Backend ready? | Screen built? |
|---|---|---|---|
| Signup (identity, ± invite) | `POST /auth/signup` | ✅ | ✅ |
| Login | `POST /auth/login` | ✅ | ✅ |
| Google OAuth | OAuth strategy | ✅ | ✅ |
| Silent token refresh | `POST /auth/refresh` | ✅ | ✅ (in `api-client`) |
| Sign out / everywhere | `POST /auth/logout`, `/auth/logout-all` | ✅ | ✅ |
| Session list / revoke device | `GET /auth/sessions`, `DELETE /auth/sessions/:id` | ✅ | ✅ |
| Name your workspace | `PATCH /orgs/:orgId` | ✅ | ✅ (`/welcome`) |
| Org switcher / `/auth/me` | `GET /auth/me` | ✅ | ⬜ (placeholder only) |
| Create org | `POST /orgs` | ✅ | ⬜ |
| Invite member | `POST /orgs/:id/invitations` | ✅ | ⬜ |
| Accept invite | `POST /orgs/invitations/accept` | ✅ | ⬜ |
| Pending invitations for me | `GET /orgs/invitations/mine` | ✅ | ⬜ (blocks Google-on-invite) |
| Member list / remove / role change | `GET/DELETE/PATCH /orgs/:orgId/members...` | ✅ | ⬜ |
| Password reset | — | ❌ **not in backend** | ⬜ |
| Document list/CRUD | documents endpoints (M2) | ⬜ | ⬜ |
| Search | search endpoint (M4) | ⬜ | ⬜ |
| Chat (streaming) | chat/SSE endpoint (M5) | ⬜ | ⬜ |

**CORS is no longer a blocker.** `app.enableCors()` was added to the backend's `main.ts`
(2026-08-09), driven by a `CORS_ORIGINS` env var that defaults to `http://localhost:3001`.
The allowlist is explicit rather than `origin: true` — the access token comes back in the
response body, so a permissive origin would let any site read authenticated responses.
If the frontend ever moves off :3001, set `CORS_ORIGINS` in the backend's `.env`.

## Conventions

- Every data-fetching hook takes `orgId` explicitly as an argument — never pull it from a
  module-level "current org" variable, for the same reason the backend won't trust an
  implicit org context.
- Handle `403` from `OrgMembershipGuard`-protected routes by redirecting to `/orgs` (user
  tried to access an org they're not in), and `401` by redirecting to `/login`.
- Role-based UI (e.g. hiding "invite member" from MEMBER role) is a convenience, not
  security — the backend enforces the real check. Don't skip backend validation because
  the button was hidden.

## Testing conventions

- Playwright specs live in `test/e2e/`, one spec per screen area, written once that screen
  is actually built (not ahead of time)
- Mock API responses for UI-only tests where you're testing rendering/interaction, not the
  real integration; use a real running backend for at least one full happy-path spec per
  major flow (signup → org → invite → accept, as an example)

## What NOT to do

- Don't build a login/signup UI assuming a token shape or storage mechanism until it's
  confirmed against the actual backend response — check `auth.md` again if backend changes
  how it issues tokens
- Don't build password reset UI — still no endpoint as of 2026-08-11, see `auth.md`'s
  "Not built yet". Ask for the contract before building it
- Don't call `POST /auth/refresh` outside `lib/api-client.ts`, and don't add an org-name
  field to signup. Both are explained above; both fail in ways that look like something else
- Don't build screens for anything in the backend roadmap's "out of scope" list (billing,
  file upload, integrations, per-document permissions)

## Current State

_(Update as screens get built — this should always match the tracking table above.)_

- [x] Impeccable installed (`.claude/skills/impeccable/`). `/impeccable init` run —
      `PRODUCT.md` exists at the repo root and is the source of truth for product facts
      (users, purpose, positioning, constraints, accessibility bar). `DESIGN.md` does
      **not** exist yet — but the precondition for writing it is now met: the auth screens
      established the visual world (tokens in `app/globals.css`, primitives in
      `components/ui/`). Run `/impeccable document` to capture it before the next screen
      drifts from it. `.impeccable/live/config.json` configures `/impeccable live`
      (no CSP in this project, nothing was patched). Its install also added PostToolUse/Stop
      hooks to `.claude/settings.local.json`; move that `hooks` block to
      `.claude/settings.json` if the whole repo should get them.
- [x] Project skeleton (Next.js boots, hits backend health check)
  - `create-next-app` at the repo root — no nested folder. Next.js 16.3, React 19.2,
    TypeScript, Tailwind v4, ESLint. App Router, no `src/` dir, `@/*` import alias.
  - `lib/api-client.ts` — typed fetch wrapper. Every failure becomes an `ApiError` carrying
    the HTTP status (transport/CORS failures get status 0), so callers act on 401/403
    without parsing messages. `apiUrl()` for links the browser must navigate to.
  - `lib/auth.ts` — localStorage token helpers, plus `onTokenChange` (fires across tabs).
    `clearToken` is local-only: there is no revocation endpoint, so it stops this browser
    sending the token without invalidating it server-side.
  - `lib/api-types.ts` — hand-written mirrors of the backend DTOs, each annotated with the
    backend file it came from. Swappable for types generated from `/docs-json` later.
  - `app/providers.tsx` — React Query provider. The 401→`/login` and 403→`/orgs` redirects
    from Conventions live here once, in `QueryCache`/`MutationCache` `onError`, so no screen
    reimplements them. 4xx is never retried (retrying a 401 races the redirect).
  - `lib/hooks/` — `useCurrentUser` (`GET /auth/me`), `useMyOrgs`, `useOrgMembership(orgId)`.
    All take `orgId` explicitly; all are disabled when no token is stored.
  - `app/page.tsx` — placeholder landing page whose only job is the health check. It fetches
    **server-side**, which is why it works despite the CORS gap. Replace it, don't polish it.
  - Playwright wired up (`playwright.config.ts`, `test/e2e/skeleton.spec.ts`, chromium
    installed). The one spec asserts the page renders and the health check *ran* — not that
    the backend was up, which is a fact about your machine rather than a regression.
  - `next.config.ts` pins `turbopack.root` to this repo; without it Turbopack walks up to an
    unrelated `package-lock.json` on this machine and warns.
  - Verified: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e` all
    green, and the health check rendered `{"status":"ok"}` against the running backend.
  - `docs/auth.md` and `docs/roadmap.md` copied from the backend repo — re-copy if they change.
- [x] Auth screens — `/login`, `/signup` (both modes), `/auth/callback`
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
  - `lib/validation/auth.ts` — zod mirrors of the signup/login DTOs, including bcrypt's
    72-**byte** password cap. `toSignupPayload` is the one place the `orgName` /
    `invitationToken` mutual exclusion is enforced.
  - `lib/auth-errors.ts` — status → user-facing copy. 401 on login is deliberately vague
    about which half was wrong, matching the backend's own effort not to leak account
    existence. Transport failures (status 0) get their own "can't reach the server" message.
  - `lib/hooks/use-establish-session.ts` — the single post-auth path (store token → clear
    the query cache → navigate). Password login, signup, and the OAuth callback all call it.
  - `app/providers.tsx` gained `meta: { skipAuthRedirect: true }`. The auth mutations set
    it, because a 401 from `/auth/login` means "wrong password" and a 403 from
    `/auth/signup` means "that invitation is for another email" — neither should trigger
    the global session redirects.
  - **Google is hidden on the invite path on purpose.** `AuthService.validateOAuthUser`
    unconditionally creates a *new* org for a new user and ignores invitation tokens, so an
    invited person using it would land in an org of their own with the invitation still
    pending. Don't "fix" this by showing the button.
  - Design tokens live in `app/globals.css`: one light palette, swapped under
    `prefers-color-scheme: dark`. **System theme only — no toggle, no `data-theme`, no
    stored preference.** Text pairs are verified ≥4.5:1 and control boundaries ≥3:1 in both
    presentations; `--border` is decorative and does *not* meet 3:1, so anything whose edge
    is the sole indicator of a control uses `--control`.
  - `components/ui/` — hand-owned shadcn-style primitives (`button`, `input`, `label`,
    `field`, `alert`) on `radix-ui` + `cva`. `Field` owns all id/aria wiring via a
    render-prop; the required asterisk sits *outside* `<Label>` so it stays out of the
    control's accessible name.
  - Verified: `npm run typecheck`, `npm run lint`, `npm run build` green; 40 Playwright
    specs pass (`login`, `signup`, `token-refresh`, `sessions`, mocks in `test/e2e/support/`).
    Screens checked by hand in light and dark, desktop and mobile.
- [x] **Refresh tokens, sessions, and real logout** (2026-08-11) — the backend replaced the
      single 7-day token with a 15-minute JWT + rotating 30-day refresh token, added session
      management, and dropped `orgName` from signup. What that turned into here:
  - `lib/auth.ts` stores a *pair* plus a derived `expiresAt` (from `expiresIn`, not by
    decoding the JWT — the server already told us). Reads and writes go together; a partial
    pair is rejected as "no session".
  - `lib/api-client.ts` owns refreshing: proactive when the token is inside a 60s skew
    window, reactive once on a 401, single-flight via an in-page promise **and** a Web Lock
    so two tabs can't both spend the same rotating token. A failed refresh throws 401
    rather than sending the request anonymously — an anonymous call to a public route would
    *succeed* and hide that the user was logged out.
  - `/settings/sessions` — device list with `current` marked, per-device revoke
    (optimistic), and a confirmed "sign out everywhere". `lib/device-label.ts` turns a raw
    User-Agent into "Chrome on macOS" and falls back to the raw string rather than
    inventing "Unknown device".
  - `/welcome` — names the auto-created org via `PATCH /orgs/:orgId`. Skippable; nothing
    downstream depends on it.
  - `lib/format-time.ts` pins `Intl` to `"en"` to match `<html lang>`. Left as the OS
    locale it produced German timestamps inside an English page — a real a11y fault, not
    just a cosmetic one. That constant is the single place real i18n would change.
  - **Do not add an org-name field to signup.** `forbidNonWhitelisted` makes it a 400.
- [ ] Org switcher + creation — `/orgs` currently renders `components/orgs/org-landing-stub.tsx`,
      a deliberate **placeholder** so sign-in lands somewhere real instead of a 404. It shows
      the raw `GET /auth/me` result and a local sign-out. Replace the file wholesale; don't
      grow it into the real screen.
- [ ] Invite/member management
- [ ] Document screens
- [ ] Search screen
- [ ] Chat screen
- [ ] E2E test pass
- [ ] Deployed to Vercel