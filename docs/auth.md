# Authentication & Membership

How identity, organizations, and roles fit together — and what happens in each situation
a real user can end up in.

> For *why* these choices were made (and what they cost), see
> [`decisions.md`](decisions.md) — D-01 through D-10, D-34, and D-35 to D-37 (sessions).

---

## The one idea everything else follows from

**An account and a membership are different things.**

```
User  ──────< Membership >──────  Organization
(who you are)   (what you can do,      (where)
                 per organization)
```

- A **User** is your identity: email, password hash, name. You have exactly one, forever.
- A **Membership** joins one user to one organization *with a role*. You can have many.
- An **Organization** owns documents, chat sessions, and members.

Most confusion about this system dissolves once those are separated. "Signing up" and
"joining an organization" feel like one action because they usually happen together — but
they are independent, and the invite flow is precisely the case where they come apart.

The database enforces exactly this: `@@unique([userId, orgId])` on `Membership` means *one
membership per user per org* — not one org per user. Nothing stops you belonging to ten.

---

## Your role is per-organization, not global

This is the part that trips people up. You are not "an owner" or "a member". You are an
owner **of Acme** and a member **of Globex**, at the same time, with the same login.

```
                    ┌──────────────┐
        OWNER  ─────│  Acme        │   you founded this one
                    └──────────────┘
   you  ──┤
                    ┌──────────────┐
       MEMBER ─────│  Globex      │   you were invited here
                    └──────────────┘
                    ┌──────────────┐
        ADMIN  ─────│  Initech     │   invited, then promoted
                    └──────────────┘
```

Nothing about your Acme ownership gives you any power in Globex. Roles do not leak across
organizations, and there is no global "superuser" role.

**This is the reason the access token contains no organization context.** One token has to
work everywhere you belong, so the organization is chosen *per request* via the `:orgId` in
the URL, and your role there is re-read from the database each time. (See decision D-01.)

---

## The three ways a membership gets created

There are exactly three, and no others.

### 1. You found an organization

You have no account. You sign up; an organization is created for you and you become its
**OWNER**.

```
POST /auth/signup
{ "email": "...", "password": "...", "name": "Alice" }

  → creates User + Organization + Membership(OWNER)   [one transaction]
  → the org is named "Alice's Organization"
  → returns an access token
```

**Signup does not accept an organization name.** The Google OAuth callback is a redirect
with no request body, so that path could never collect one — accepting it on the email path
would mean two entry points that provision organizations differently, and an invited user
arriving via Google would land somewhere subtly different from one arriving via email. Both
paths therefore derive the same placeholder, and the org is renamed afterwards:

```
PATCH /orgs/:orgId      (authenticated, OWNER or ADMIN)
{ "name": "Acme" }
```

The client is expected to prompt for a real name on first run. Nothing is blocked if the
user skips it.

### 2. You are invited, and you have no account yet

Someone with OWNER or ADMIN in an org invites your email. You sign up **with the token** —
and no organization of your own is created.

```
POST /auth/signup
{ "email": "...", "password": "...", "name": "Bob", "invitationToken": "abc123…" }

  → creates User + Membership(invited role, in the INVITING org)   [one transaction]
  → marks the invitation used
  → returns an access token
```

This is the only thing `invitationToken` changes: with it, no organization of your own is
created. Without it, you found one.

### 3. You are invited, and you already have an account

**This is the case that prompted this doc.** You log in as usual and accept the invitation.
It *adds* a membership; nothing about your existing account or organizations changes.

```
POST /orgs/invitations/accept      (authenticated)
{ "token": "abc123…" }

  → creates Membership(invited role) in the inviting org
  → marks the invitation used
```

Concretely, from the e2e suite: Dave owns *Dave Org*. Alice's admin invites him to *Acme*.
After accepting, Dave has **two** organizations — still `OWNER` of his own, now `MEMBER` of
Acme. His original role is untouched.

---

## Which path applies to me?

|  | **No account yet** | **Already have an account** |
|---|---|---|
| **Not invited** | Sign up → an org is created and you own it | Create another org with `POST /orgs` → you own that one too |
| **Invited** | Sign up with `invitationToken` → you join theirs, no org of your own | `POST /orgs/invitations/accept` → you gain a second membership |

Note the top-right cell: an existing user can always found *additional* organizations via
`POST /orgs`, becoming OWNER of each. Founding is not limited to signup — and `POST /orgs`
**does** take a name, because by then there is a form to collect one.

### Invited, but you didn't use the link

A fourth situation that isn't a fourth way to gain a membership, but does need an answer:
you were invited and then created an account without the token — either by signing up from
scratch, or by signing in with Google, which cannot carry the token through the OAuth
redirect. You now own an organization of your own and the invitation is still pending.

```
GET  /orgs/invitations/mine                      (authenticated, verified email)
POST /orgs/invitations/:invitationId/accept      (authenticated, verified email)
```

The listing returns the inviting org and who invited you. It **does not return the token** —
that is a secret meant for the email channel, and re-emitting it over the API would put a
bearer credential into response logs and browser history for nothing. Redeeming by id is
safe for the same reason redeeming by token is: the token was never what authorized it. The
email check in `assertInvitationUsable` is, and it applies identically to both. Somebody
else's invitation id is a `403`.

**Both of these require a confirmed email address**, and that requirement is what makes the
paragraph above true. These two routes authorize purely on "this invitation was addressed to
you" — so until the address is proven, they would be comparing one string the caller typed
against another. Anyone could register a colleague's email, list their pending invitations,
and accept one. See [Confirming your email address](#confirming-your-email-address).

The token form of accept needs no verification: holding a token that was mailed to the
address *is* the proof, and redeeming one marks the account verified on the way through.

---

## Sequence: invited user who is brand new

```
Alice (OWNER of Acme)        API                         Bob (no account)
   │                          │                                │
   ├─ POST /orgs/:id/invitations ─────────────>                │
   │    { email: bob@…, role: MEMBER }        │                │
   │  <──────── invitation + token ───────────┤                │
   │                          │                                │
   ├─ sends Bob the link ──────────────────────────────────────>│
   │                          │                                │
   │                          │  <── POST /auth/signup ────────┤
   │                          │      { …, invitationToken }    │
   │                          │                                │
   │                          ├─ verify: exists? unused?       │
   │                          │  unexpired? email matches?     │
   │                          ├─ create User                   │
   │                          ├─ create Membership(MEMBER, Acme)
   │                          ├─ mark invitation used          │
   │                          │  ─────── token ───────────────>│
   │                          │                     Bob is in Acme.
   │                          │                     He owns nothing else.
```

## Sequence: invited user who already exists

```
Dave (OWNER of Dave Org)      API
   │                           │
   │  ── POST /auth/login ─────>│
   │  <───── token ─────────────┤
   │                           │
   │  ── POST /orgs/invitations/accept { token } ──>
   │                           ├─ verify (same four checks)
   │                           ├─ create Membership(MEMBER, Acme)
   │                           ├─ mark invitation used
   │  <──── membership ─────────┤
   │
   │  GET /orgs  →  [ Dave Org (OWNER), Acme (MEMBER) ]
```

---

## Two tokens, two different jobs

Every successful signup, login, OAuth callback, and refresh returns the same shape:

```json
{
  "accessToken":  "eyJhbGciOi…",   // JWT, 15 minutes, sent on every request
  "refreshToken": "k7Qw1s0nHh3…",  // opaque, 30 days, sent only to /auth/refresh
  "expiresIn":    900,             // access token lifetime, in seconds
  "user":         { … }
}
```

|  | **Access token** | **Refresh token** |
|---|---|---|
| Form | Signed JWT, stateless | Random 32 bytes, a row in `refresh_tokens` |
| Lifetime | 15 minutes | 30 days, sliding — each refresh resets it |
| Sent to | Every route, as `Authorization: Bearer …` | Only `POST /auth/refresh` and `POST /auth/logout`, in the body |
| Revocable? | **No** — that is what stateless means | Yes, immediately |
| Stored server-side? | Not at all | Only its SHA-256 hash |

**Why two.** A JWT cannot be un-issued, so its lifetime *is* its compromise window. Fifteen
minutes is a window worth accepting; seven days is not. The long-lived half lives in the
database, where logging out can actually kill it.

### The refresh cycle

```
  ── request with access token ─────>  200
       … 15 minutes pass …
  ── request with access token ─────>  401
  ── POST /auth/refresh { refreshToken } ──>  200  { new accessToken, NEW refreshToken }
  ── retry the request ─────────────>  200
```

**The client must store the new refresh token.** The old one is dead the moment it is used —
see below for what happens if it is presented again.

### Rotation and reuse detection

Each login starts a **token family**. Refreshing consumes the current token and issues its
successor in the same family:

```
login ──> T1 ──refresh──> T2 ──refresh──> T3        (family A, one device)
login ──> U1 ──refresh──> U2                        (family B, another device)
```

Presenting a token that was already spent means a copy of it exists somewhere — the legitimate
client would be holding the newest one. The server cannot tell victim from thief, so it revokes
**the whole family**:

```
attacker steals T2, uses it   ──>  200, attacker gets T3'
real client later uses T2     ──>  401  +  family A revoked entirely
                                          (T3' dies too — the attacker is out)
                                   family B untouched — the other device stays logged in
```

The cost is that the real user has to log in again. That is the deliberate direction to fail.

### Seeing and ending sessions

Because every login is a family, a family is exactly what a user means by "a device":

```
GET /auth/sessions          (authenticated)

[
  { "id": "0f6a1e9c-…", "current": true,  "userAgent": "Mozilla/5.0 (iPhone…",
    "ipAddress": "203.0.113.42", "startedAt": "…", "lastActiveAt": "…", "expiresAt": "…" },
  { "id": "b31d7f04-…", "current": false, "userAgent": "Mozilla/5.0 (Macintosh…", … }
]
```

- **`id` is the family id, not the token id.** The token is replaced every 15 minutes; the family
  lasts as long as the session, so it's the only id a UI can hold onto.
- **`current`** comes from the `sid` claim in the access token — the server knows which session
  asked, so the client doesn't have to guess which row is itself.
- **`lastActiveAt`** is the last *refresh*. Requests made with a still-valid access token don't
  touch the database, so this is accurate to one access-token lifetime, not to the second.
- **`userAgent` and `ipAddress` are hints, not evidence.** Both are client-controlled. Nothing in
  the system makes a decision based on them; they exist so a human can recognise a device.

| Endpoint | Auth | Effect |
|---|---|---|
| `POST /auth/logout` | none — the refresh token *is* the credential | Ends that one session |
| `DELETE /auth/sessions/:sessionId` | access token | Ends one *other* session — "log out that device" |
| `POST /auth/logout-all` | access token | Ends every session, immediately, including the caller's |

`logout` is public on purpose: it has to work after the access token has expired, which is
precisely when someone closes a tab and comes back later. It always answers `204`, even for a
token that never existed — answering differently would make it a way to test whether a token is
real. For the same reason, a session id belonging to someone else answers `404`, identically to one
that was never issued.

### How immediate is "logged out"?

This is the one place the two token types visibly differ, and it's worth being precise:

| | Refresh token | Access token already issued |
|---|---|---|
| `POST /auth/logout` | dead instantly | works until it expires (≤ `expiresIn`) |
| `DELETE /auth/sessions/:id` | dead instantly | works until it expires (≤ `expiresIn`) |
| `POST /auth/logout-all` | dead instantly | **dead instantly** |

Ending a single session can't reach an access token in the wild — nothing is stored about it to
check against. Ending *all* of them can, because it stamps a revocation instant on the account and
`JwtStrategy` compares every token's issue time against it:

```
logout-all at T  ──>  sessionsRevokedAt = T
                      any access token issued before T is refused on its next request
```

That check is free: `JwtStrategy` already reads the user row on every request to catch deleted
accounts, so this is one more column on a query that was happening anyway.

One wrinkle worth knowing: a JWT's `iat` is in whole seconds and rounds down, so the comparison is
done in seconds. A token minted in the *same second* as the revocation survives — deliberately,
because comparing in milliseconds would reject the access token from a login 400 ms later.

---

## What the token is, and what it isn't

The JWT payload is deliberately minimal:

```json
{ "sub": "<userId>", "email": "<email>", "sid": "<sessionId>", "iat": 1786000000, "exp": 1786000900 }
```

**It proves who you are, and which session you're in. It says nothing about where you can act.**

`sid` names the session so the session list can mark one entry as yours; it is not an authorization
claim. `iat` is compared against the account's revocation instant on every request — that is what
makes "log out everywhere" immediate.

Every org-scoped request therefore names the organization in the path, and
`OrgMembershipGuard` re-reads your membership from the database before the request reaches
any service:

```
GET /api/v1/orgs/<orgId>/members
       │
       ├─ JwtAuthGuard        → who are you?           (401 if the token is bad)
       ├─ OrgMembershipGuard  → do you belong HERE?    (403 if not a member)
       │                        attaches verified orgId + role
       ├─ RolesGuard          → is your role enough?   (403 if not)
       └─ Service             → query filtered by that verified orgId
```

Two consequences worth knowing:

- **Role changes take effect immediately.** Demote someone and their very next request uses
  the new role. Nothing is cached in the token.
- **A token for org A is useless against org B.** It isn't scoped to A in the first place —
  authorization is decided per request, by membership.

Discover what you can act on with `GET /auth/me`, which returns your memberships and roles.

---

## Confirming your email address

`users.emailVerifiedAt` records when an address was actually **proven** to belong to an
account — as opposed to merely typed into a form. `GET /auth/me` reports it as
`emailVerified`.

### Why it exists

Anyone can sign up with anyone's email. Nothing stops that, and nothing should — the
interesting question is what the address is then *worth*. Before verification the answer was
"quite a lot", because two routes authorize purely on it:

```
1. Acme invites victim@acme.com as ADMIN. The link goes to the real inbox.
2. Attacker signs up as victim@acme.com. Succeeds — nothing checks the inbox.
3. Attacker calls GET /orgs/invitations/mine       → the invitation is listed.
4. Attacker calls POST /orgs/invitations/:id/accept → they are now an ADMIN of Acme.
```

The email comparison in `assertInvitationUsable` was doing exactly what it claimed. It was
comparing the attacker's string to the attacker's string.

### Three ways to become verified

| How | Why it counts as proof |
|---|---|
| Click the link in the confirmation email | The obvious one |
| Sign up with an `invitationToken` | That token was delivered to the address; holding it means reading the inbox |
| Sign in with Google | Google asserts the address, and `GoogleStrategy` rejects any profile whose `email_verified` is not true |

So the only accounts that start unverified are plain email/password signups — and they get a
link automatically.

```
POST /auth/verify-email          { token }     public, single-use, 24h
POST /auth/verify-email/resend                 authenticated, 60s cooldown
```

Unknown, expired, and already-spent tokens all answer with the same `400` and the same
message: the remedy is identical in every case, and the differences are only useful to
someone probing. Only the SHA-256 of the token is stored, so a database leak yields nothing
redeemable.

### The token never comes back over the API

This is the part worth understanding, because the obvious shortcut breaks the feature
entirely. There is no mail provider yet, and invitations already return their token directly
in the API response as a stand-in for sending it — so doing the same here looks consistent.

It isn't. The entire property being bought is that **the person who typed the address cannot
read what was sent to it**. Return the token in the signup response and the attacker in the
sequence above receives their proof of ownership in their own `201`.

Invitations get away with it because the token goes to an already-authenticated admin who is
trusted with it. That doesn't transfer. So confirmation links go through `MailerService`,
whose current implementation writes them to the server log — a channel the attacker doesn't
control. E2E tests swap in an in-memory outbox and read the link out of it, which is what a
real user does with an inbox.

### Testing it without an inbox

Fishing a 43-character token out of the server log is fine once and tedious when you need
three confirmed accounts to exercise an invitation flow. Two variables, **both required**,
make that easier on a local machine:

```
TEST_EMAIL_SUFFIX=@sift.test
TEST_EMAIL_VERIFICATION_CODE=000000
```

Then any address ending in that suffix is confirmed by posting the fixed code with the
address, since a shared code identifies nobody on its own:

```
POST /auth/verify-email   { "token": "000000", "email": "alice@sift.test" }
```

Three things bound it, because a fixed code in the wrong place is not a weaker control — it
is a complete authentication bypass, and it hands back the escalation at the top of this
section:

| Bound | Effect |
|---|---|
| **The boot fails** if either variable is set with `NODE_ENV=production` | Enforced by the Joi schema in `AppModule`, the same way the placeholder `JWT_SECRET` is rejected. Not a convention anyone has to remember |
| The code only works for addresses ending in the suffix | Leaving it switched on locally does not create a bypass on your own real address, or anyone else's |
| Failures return the same message as every other verification failure | The endpoint can't be used to discover whether the shortcut is on |

It also logs a loud warning at startup whenever it is active, for the case that actually
happens in practice: a shared or staging environment where somebody copied a `.env`.

The e2e suite deliberately does **not** use it — those tests read the real link out of an
in-memory outbox, so they keep exercising the path that ships.

### What is *not* gated on it

Everything else. An unverified account can log in, create organizations, and be invited by
token. Locking a new account out of the product until it confirms is a product decision;
this is a security one, and it covers only the routes where the address itself is the
credential.

### Signing in with Google over an unverified account

If a Google identity matches an existing account by email, what happens depends on whether
that account had verified the address:

| Local account | Result |
|---|---|
| Verified | Link `googleId` and stop — two proofs of the same address, nothing to disarm |
| **Not** verified | Link, mark verified, **discard the password**, and revoke every session |

The second row is deliberate. An unverified account only ever *claimed* the address; Google
proved it. Left alone, this is account pre-hijacking: register someone's email with a
password you know, wait for them to sign in with Google, and you hold live credentials for an
account they believe is theirs. Between a claim and a proof, the proof wins, and everything
the claim was used to set up goes with it.

The cost is real and worth stating: a legitimate user who signed up with a password, never
confirmed it, and then used Google will find their password gone. They keep the account via
Google — but until a reset flow exists they cannot set a new one.

---

## Invitation rules

An invitation is valid only if **all four** hold:

| Check | Failure |
|---|---|
| The token exists | `404` |
| It has not already been accepted | `409` |
| It has not expired (7 days) | `400` |
| Its email matches the accepting account's email | `403` |

The email check is the security-critical one. Without it, the token alone would be a bearer
credential — anyone who intercepted the link could redeem it under any address.

It is only as strong as the address it compares against, which is why addresses are now
verified. On the tokenless routes the check is the *whole* authorization, so those routes
additionally require the caller's own address to be confirmed.

Both signup-with-token and authenticated-accept run the *same* checks, from one shared
function (`src/orgs/invitation-validation.ts`), so the two paths cannot drift apart.

Other rules:

- Only **OWNER** or **ADMIN** can invite.
- Invitations may grant **ADMIN** or **MEMBER** only — never OWNER. Inviting is an ADMIN
  capability, so allowing it to mint owners would be privilege escalation.
- Inviting someone who is already a member returns `409`.
- Invitations are single-use; accepting consumes the token in the same transaction.
- An OWNER or ADMIN can **withdraw** a pending invitation
  (`DELETE /orgs/:orgId/invitations/:invitationId`), which kills the mailed link immediately.
  An invitation that was already accepted cannot be withdrawn — it is spent, and what it
  produced is a membership. Trying is a `404` rather than a silent success, so nobody
  mistakes it for having revoked someone's access.
- `GET /orgs/:orgId/invitations` shows outstanding invitations, including lapsed ones flagged
  `expired: true` — for an admin, "invited weeks ago and it timed out" is the row that needs
  re-sending, so hiding it would make it look like nobody was ever invited.

---

## How a membership ends

`DELETE /orgs/:orgId/members/:membershipId` (OWNER or ADMIN). An ADMIN cannot remove an OWNER,
and the last remaining OWNER cannot be removed at all.

**Access ends on the very next request** — no waiting out a token lifetime. This is the payoff of
the one idea at the top of this document: the token carries no org context, so
`OrgMembershipGuard` re-reads the membership row every time, and deleting that row *is* the
revocation. Nothing has to be hunted down or expired.

What happens to their data, and why:

| Data | Outcome |
|---|---|
| Documents they wrote | **Kept.** Org knowledge that happened to be typed by them — the database enforces this with `ON DELETE RESTRICT` on the author column |
| Chat sessions and messages **in that org** | **Deleted.** Private to their creator, and no admin can read them, so after removal these rows have no possible reader |
| Pending invitations they sent to that org | **Withdrawn.** An invitation is a standing grant of access and should not outlive the authority that issued it |
| Their account, refresh tokens, and other orgs | **Untouched.** Removal is org-scoped, not a sign-out — they stay signed in everywhere else |

It is all one transaction, so a removal that fails its checks (the last-owner rule, say) deletes
nothing. The response reports `{ chatSessionsDeleted, invitationsRevoked }`.

Deleting the **whole organization** is OWNER-only and cascades everything belonging to it.

---

## Roles

| Role | Can do |
|---|---|
| **OWNER** | Everything, including changing roles and deleting the organization |
| **ADMIN** | Manage members and invitations; create documents, and edit/delete *any* of them |
| **MEMBER** | Read documents, use search and chat, create documents, and edit/delete **the ones they wrote** |

The MEMBER rule was settled in M2 ([D-49](decisions.md)), replacing a planning-stage placeholder of
"members read-only" — a knowledge base only admins can add to doesn't accumulate any knowledge. The
"author or admin" test can't be a role check, because it depends on who wrote the row; it lives in
`src/documents/document-permissions.ts`.

Two guardrails:

- An organization's **last remaining OWNER cannot be removed or demoted** — otherwise it
  would be orphaned, with nobody able to administer or delete it.
- **Ownership cannot be transferred** by any endpoint yet, and OWNER cannot be granted via
  invitation or role change.

---

## Edge cases, answered

**I already have an account and get invited to another org.**
You gain a second membership. Your existing account, organizations, and roles are untouched.
Use `POST /orgs/invitations/accept`.

**I'm invited but sign up normally, ignoring the invite.**
You get your own organization and the invitation stays pending. Accept it later — it is
valid for 7 days from when it was issued.

**I'm invited to two organizations.**
Accept both. You end up with two memberships, each with its own role.

**Someone invites an email that already belongs to a member.**
`409`. Membership is unique per `(user, org)`.

**Two people sign up with the same email at the same moment.**
The database's unique index decides; the loser gets `409`, not a `500`. (See D-12.)

**Can I be OWNER of one org and MEMBER of another?**
Yes — that's the normal case for anyone who founded a workspace and was later invited to
someone else's.

**Can an ADMIN promote themselves to OWNER?**
No. Role changes are OWNER-only, and OWNER isn't an assignable role in any case.

---

## Not built yet

Honest gaps, so nobody assumes otherwise:

| Missing | Effect today |
|---|---|
| A real mail transport | `MailerService` exists as a seam, but the only implementation writes to the server log. Confirmation links are therefore visible to the operator, not the user. Invitation tokens are still returned in the API response as a stand-in |
| Friendly device names / locations | The session list shows a raw `User-Agent` and IP, not "iPhone · Mumbai" — that needs a UA parser and a GeoIP database |
| Any alert when reuse is detected | A stolen token revokes the session and logs a warning server-side; the user just sees an unexplained logout |
| Absolute session cap | The 30-day window slides on every refresh, so an actively-used session never forces a re-login |
| Leaving an organization | A MEMBER cannot remove themselves — removal requires OWNER or ADMIN |
| Ownership transfer | No endpoint grants OWNER to anyone |
| Invitations through Google signup | The OAuth callback carries no token, so an invited user signing in with Google founds an org of their own and must then redeem via `GET /orgs/invitations/mine`. Threading the token through the OAuth `state` parameter would close this |
| Password reset and change | No flow exists. This matters more than it used to: signing in with Google against an unverified local account discards that account's password (see below), and there is currently no way to set a new one |

---

## Where the code lives

| Concern | File |
|---|---|
| Signup, login, OAuth, `/auth/me` | `src/auth/auth.service.ts` |
| Access token issuing and verification | `src/auth/strategies/jwt.strategy.ts` |
| Refresh tokens: issue, rotate, revoke, list sessions | `src/auth/refresh-token.service.ts` |
| Whether `req.ip` is the client or the proxy | `src/common/trust-proxy.ts` |
| Token lifetimes (and their env vars) | `src/auth/auth.constants.ts` |
| Invitation rules (shared by both paths) | `src/orgs/invitation-validation.ts` |
| Issuing and consuming confirmation tokens | `src/auth/email-verification.service.ts` |
| Where outbound mail goes | `src/common/mailer/mailer.service.ts` |
| "Have you proven this address?" | `src/common/guards/email-verified.guard.ts` |
| Invites, membership, roles | `src/orgs/orgs.service.ts` |
| "Do you belong to this org?" | `src/common/guards/org-membership.guard.ts` |
| "Is your role enough?" | `src/common/guards/roles.guard.ts` |
| End-to-end proof of all of the above | `test/e2e/auth-flow.e2e-spec.ts` |
| Rotation, reuse detection, logout, end to end | `test/e2e/refresh-token.e2e-spec.ts` |
| Verification, and the escalation it blocks | `test/e2e/email-verification.e2e-spec.ts` |
