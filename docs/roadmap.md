# AI Knowledge Base SaaS — Requirements & Roadmap

A multi-tenant team knowledge base with semantic search and an AI chat copilot (RAG). Built to showcase full-stack + AI depth for EU job applications.

---

## 1. Scope

### In scope (MVP)
- Multi-tenant orgs/workspaces with roles (Owner, Admin, Member)
- Email/password **and** Google OAuth login
- Plain text / Markdown documents only (no file upload parsing yet)
- Semantic search across an org's documents
- AI chat copilot that answers questions using retrieved document chunks (RAG)
- E2E test coverage on critical flows
- Dockerized, deployed, CI/CD pipeline

### Explicitly out of scope for now (Phase 2 ideas)
- PDF/DOCX upload and parsing
- Billing/Stripe integration
- Real-time collaborative editing
- Slack/Notion integrations
- Fine-grained per-document permissions (org-level access is enough for MVP)

---

## 2. Tech Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL + `pgvector` extension (no separate vector DB) |
| Background jobs | BullMQ + Redis |
| AI | Gemini API (Flash for chat, embedding model for vectors) |
| Auth | NextAuth or Passport.js — email/password + Google OAuth |
| Testing | Jest (unit), Playwright (E2E) |
| Deploy | Vercel (frontend), Render (backend + Postgres + Redis) |
| CI/CD | GitHub Actions |

---

## 3. Data Model (high level)

- **Organization** — id, name, plan (unused for now)
- **User** — id, email, passwordHash (nullable if OAuth-only), name
- **Membership** — userId, orgId, role (Owner / Admin / Member)
- **Document** — id, orgId, title, content (markdown), createdBy, updatedAt
- **Chunk** — id, documentId, content, embedding (vector), tokenCount
- **ChatSession** — id, orgId, userId, title
- **Message** — id, chatSessionId, role (user/assistant), content, createdAt

Multi-tenant isolation rule: **every query scoped by `orgId`, enforced at the service layer, not just the UI.** This is the detail interviewers actually probe on.

---

## 4. Milestones

### M0 — Project skeleton
- Monorepo or two repos (frontend/backend)
- NestJS boots, connects to Postgres
- Next.js boots, hits a health-check endpoint
- **Done when:** both apps run locally, talk to each other, committed to GitHub

### M1 — Auth & multi-tenancy foundation
- Email/password signup+login
- Google OAuth login
- Org creation on signup, invite-by-email flow
- Roles: Owner, Admin, Member with basic permission checks
- Org switcher in the UI
- **Done when:** two separate users in two separate orgs cannot see each other's data — verify this manually before moving on

### M2 — Document CRUD
- Create/edit/delete markdown documents, scoped to org
- List + view documents
- **Done when:** documents are fully isolated per org and editable by Admin/Owner roles only (Members read-only, or your choice — decide and note it)

### M3 — Embedding pipeline
- On document save, chunk the markdown (simple paragraph/heading-based chunking is fine)
- Background job (BullMQ) generates embeddings via Gemini, stores in `pgvector`
- Re-embed on document edit
- **Done when:** editing a doc reliably updates its chunks/embeddings without duplicate stale entries

### M4 — Semantic search
- Query endpoint: embed the search query, do a vector similarity lookup, return top-N chunks with source document links
- **Done when:** a search for a concept (not exact keyword) returns the right document

### M5 — AI chat copilot (RAG)
- Chat UI with streaming responses (SSE)
- Backend: retrieve relevant chunks → build prompt → stream Gemini response
- Persist chat history per session
- **Done when:** the assistant answers correctly from your own docs and says it doesn't know when the answer isn't in them (this "don't hallucinate outside context" behavior is worth explicitly testing)

### M6 — Testing pass
- Playwright: signup, org creation, invite flow, doc CRUD, chat flow (mock the LLM call for speed/determinism)
- Jest: chunking logic, permission checks
- **Done when:** test suite runs green in CI, not just locally

### M7 — Dockerize & CI/CD
- Dockerfiles for both services
- GitHub Actions: lint → test → build → deploy on merge to main
- **Done when:** a fresh clone + `docker compose up` works with no manual steps

### M8 — Deploy
- Frontend → Vercel, Backend+DB+Redis → Render
- **Done when:** you can hand someone a live URL and it works

### M9 — Polish for portfolio
- README with architecture diagram
- Short demo video/GIF
- One paragraph explaining the RAG + multi-tenancy design decisions (this is what you'll actually talk about in interviews)

---

## 5. Suggested pacing (flexible, not a deadline)

Since there's no hard deadline, treat each milestone as a stopping point where the project is in a genuinely working state — never leave it half-broken between sessions. Rough effort weighting if you want a sense of proportion:

- M0–M2 (foundation): lightest lift, get moving fast
- M3–M5 (the AI core): where most of your time should go — this is the differentiator
- M6–M9 (testing, deploy, polish): don't skip these even though they feel like "extra" — this is exactly what closes your skill gaps for EU applications
