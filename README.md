# Sift — Frontend

Next.js frontend for Sift, a multi-tenant AI knowledge base. Talks to the [Sift
backend](../backend) over HTTP only; they are separate repos.

Project memory and conventions live in [`CLAUDE.md`](CLAUDE.md) — read that before
building a screen. The backend's auth model is mirrored in [`docs/auth.md`](docs/auth.md).

## Status

Skeleton only. The app boots, and `/` health-checks the backend. No product screens are
built yet — see the screen-by-endpoint tracking table in `CLAUDE.md` for what is unblocked.

## Getting started

```bash
npm install
cp .env.example .env.local   # defaults already point at a local backend
npm run dev                  # http://localhost:3001
```

The backend must be running separately on port 3000 (`npm run start:dev` in `../backend`)
for the health check on `/` to go green. **Ports differ on purpose** — both default to 3000,
so this app is pinned to 3001.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3001 |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright (starts or reuses the dev server) |

## Layout

```
app/          # App Router routes; providers.tsx holds the React Query client
lib/          # api-client.ts, auth.ts, api-types.ts, query-keys.ts, hooks/
test/e2e/     # Playwright specs, one per screen area
docs/         # copies of the backend's auth.md and roadmap.md
```

## Two things to know before contributing

**Roles are per-organization, not global.** There is no "current user role" — only a role
*in a given org*. Every org-scoped route carries `:orgId` in the URL, and every data hook
takes `orgId` as an explicit argument. Switching orgs is a navigation, not a state change.

**Role-based UI is a convenience, not security.** The backend re-verifies membership and
role on every request. Hiding a button is not a check.

## Known gap

The backend has not enabled CORS, so browser-side calls to it will fail until it does.
Server Components can reach it (that is how `/`'s health check works). This needs fixing in
the backend repo before the auth screens can work.
