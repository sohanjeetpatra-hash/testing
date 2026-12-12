# ViralLens — Chat With Your Documents

Sign up, upload PDFs, ask questions about them in plain language, get answers
with citations back to the exact document and page. Built from scratch with
retrieval-augmented generation (RAG) — no third-party "chat with your docs"
product or template.

Everything runs **locally**: a local LLM and a local embedding model via
[Ollama](https://ollama.com), no OpenAI/Anthropic/etc. API key required. That
was a deliberate scope choice — see **Decisions and trade-offs** below for
what it costs.

## How to run it

**Requires:** Docker and Docker Compose. Nothing else — no API keys, no
accounts.

```bash
git clone <this repo>
cd virallens   # or whatever you cloned it as
docker compose up --build
```

Then open **http://localhost:3000**, sign up, upload a PDF, and ask it
something.

**The first `--build` will be slow** — the `ollama` image's build step pulls
the two small local models it needs (`llama3.2:1b` for chat,
`nomic-embed-text` for embeddings, ~1-2GB total) and bakes them into the
image, rather than downloading them on every container start. Once built,
starting/stopping the stack is fast; you only pay that cost again if you
change which models are used (see `ollama/Dockerfile`).

A deployed instance (if this README was submitted alongside a live URL) is
linked separately — see the submission notes / PR description.

## Live demo deployment (free tier) - differences from the local stack

The live instance runs on Render's free tier, which cannot host Ollama
(models need ~2GB RAM vs a 512MB limit). It therefore uses hosted free-tier
models instead: `CHAT_PROVIDER=groq` for answers and `EMBED_PROVIDER=gemini`
for embeddings (`EMBED_PROVIDER=local` is an in-process fallback). Keys are
environment variables set in the host dashboard, never committed. Consequences:
document text and questions leave the server for those providers (the
"fully local" guarantee only holds for `docker compose up`), and free
services sleep when idle, so the first request after a pause can take about a
minute. Do not switch embedding providers on a database that already holds
documents; vectors from different models are not comparable.

## How it works

```
Browser → Next.js (frontend) → Express (backend) → Postgres+pgvector
                                       ↓
                                    Ollama (local LLM + local embeddings)
```

- **Auth**: email/password, bcrypt-hashed, JWT in an httpOnly cookie.
  The frontend never talks to the backend directly from the browser — Next's
  `rewrites()` proxies `/api/*` to the Express service, so the cookie is
  always first-party regardless of how frontend/backend end up deployed
  relative to each other (same host, different subdomains, whatever).
- **Upload**: PDF only, 25MB cap. Parsed page-by-page with `pdfjs-dist`,
  which also does a best-effort reconstruction of tables (see "Tables" under
  Decisions below — this is the single biggest known limitation).
- **Chunking**: per-page, ~1000 characters with overlap, so every chunk
  carries one exact page number. Never chunks across a page boundary — we
  traded slightly worse chunk boundaries for 100% accurate citations, because
  "I need to see where each answer came from" was the most emphasized
  requirement in the brief.
- **Embeddings**: `nomic-embed-text` via local Ollama, stored as `vector(768)`
  columns in Postgres (`pgvector` extension), indexed with `ivfflat` +
  cosine distance.
- **Retrieval**: top-6 nearest chunks by cosine similarity, scoped to the
  authenticated user and to the *currently active* version of each document
  (see Versioning below) — the SQL join makes it structurally impossible for
  stale or another user's chunks to be retrieved, not just application-level
  filtering.
- **Generation**: `llama3.2:1b` via local Ollama. The system prompt
  instructs the model to answer only from the numbered excerpts and to cite
  them inline (`[1]`, `[2]`...), and to say so plainly if the excerpts don't
  contain the answer rather than guess. The answer is returned as a single
  JSON response once the model finishes, not streamed token-by-token — see
  "Decisions and trade-offs" below for why.
- **Citations**: returned alongside the answer as a structured list
  (document name, page number, the actual excerpt text, similarity score),
  rendered as expandable chips in the UI.
- **Versioning**: uploading a new version of an existing document
  immediately supersedes the old one — as soon as the new version finishes
  processing, the old version's chunks, vectors, and file are *hard deleted*
  (not just flagged inactive), so there is no window where a question could
  retrieve the old content, and nothing of the old version lingers on disk.
- **Deletion**: deleting a document hard-deletes its row, every version,
  every chunk/vector (`ON DELETE CASCADE`), and unlinks every file from disk.
  Nothing soft-deleted, nothing recoverable — "when I delete something, I
  expect it to be gone" was taken literally.
- **Privacy / multi-tenancy**: every table that holds user content has a
  `user_id` column, and every single query in `backend/src/db/queries.ts`
  (the one file that's allowed to touch these tables) filters on it. There's
  no static file server exposing uploads — the only way to read a file is
  through an authenticated, per-user-scoped route.

## Decisions and trade-offs

- **Chat answers are a single JSON response, not a token-by-token stream.**
  The frontend never talks to the backend directly — every request goes
  through Next's `rewrites()` proxy so the auth cookie stays first-party
  (see "How it works"). Streaming a response through that kind of proxy to
  an external destination is a known source of buffering/cut-off bugs, and
  this was built and submitted without the ability to run the full stack
  end-to-end to verify streaming actually reached the browser. Rather than
  ship an unverified streaming path, the backend waits for the full answer
  and returns it in one response; the UI shows a "Thinking…" indicator
  instead of a typewriter effect. Worth revisiting once there's a real
  environment to test it in.
- **Fully local AI stack (Ollama), not a hosted API.** No external API key,
  nothing about your documents or questions ever leaves the machine the
  containers run on. The cost: a 1-2B-parameter local model is noticeably
  weaker than GPT-4-class models at nuanced reasoning over long context, and
  CPU inference is slow for longer answers. For a product this size, I'd
  normally pick a hosted frontier model for answer quality — I didn't here
  because "fully local" was the explicit brief for this build.
- **PDF table handling is heuristic, not a real table model.** `pdfjs-dist`
  gives text positions; I cluster them into rows/columns by coordinate gaps
  and render anything that looks tabular as pipe-separated cells. This
  recovers simple tables (the kind Word/Sheets/Docs export) well enough for
  retrieval, but mangles merged cells, multi-line cells, and rotated text.
  A real fix is a layout-aware table model (e.g. a small vision model over
  rendered page images) — out of scope for 48 hours; flagged here instead of
  silently shipping something that quietly drops tables.
- **No OCR for scanned (image-only) PDFs.** If a PDF has no extractable text
  layer, ingestion fails loudly (`status: failed`, with a message) rather
  than silently indexing nothing. Scanned documents are explicitly out of
  scope for v1.
- **Synchronous ingestion, not a job queue.** The upload request blocks until
  parsing/chunking/embedding finishes, so the client always gets a document
  that's either fully ready or explicitly failed — never a half-indexed one.
  This is fine at take-home scale; a real product would move this to a
  background queue (BullMQ/etc.) so a 300-page PDF doesn't hold a request
  open for a couple of minutes.
- **One PDF at a time, 25MB cap, no multi-file upload.** Kept the surface
  area small on purpose; both are easy to lift later.
- **No sharing / no teams.** Every document belongs to exactly one user,
  which was explicit in the brief ("nobody else should ever see them").
  No collaboration features were attempted.
- **No rate limiting, no email verification, no password reset.** All real
  gaps for production; left out to spend the 48 hours on the RAG pipeline
  itself rather than auth plumbing.

## What I chose not to build, and why

- **Hosted-model fallback** (e.g. "use OpenAI if a key is present, else
  Ollama") — would have doubled the auth/config surface and muddied the
  "fully local" story for a take-home that's meant to show a focused v1.
- **Multi-document cross-referencing UI** (picking which subset of documents
  to chat against) — v1 searches across all of a user's ready documents by
  similarity; it ranks relevant chunks regardless of which document they're
  in, so this mostly matters at larger document counts than a review will
  realistically test.
- **Admin/analytics surface** — no one asked for it, and it's not where the
  brief's emphasis was (data integrity, privacy, citations).

## Biggest risks in this product

1. **Answer quality ceiling from a 1-2B local model.** It will sometimes
   misread its own retrieved context or answer less precisely than a larger
   model would, especially on multi-step reasoning questions. Citations are
   the mitigation — a wrong answer that's clearly 2 pages that don't support
   it is far safer than the same wrong answer stated with false confidence.
2. **Table reconstruction is heuristic.** A dense financial table with
   merged header cells can come out scrambled, and a scrambled table fed to
   the model produces a confidently wrong number. This is the single
   highest-value thing to fix next.
3. **No virus/content scanning on uploads.** A malicious PDF (e.g. a
   decompression bomb, or one crafted to exploit a PDF-parsing
   vulnerability) is only bounded by the 25MB size cap and a parse timeout
   the library itself enforces — no sandboxing beyond the container boundary.
4. **Synchronous ingestion means a very large/complex PDF can make an upload
   request take a long time**, with nothing better than a spinner to show
   for it. No queue, no retry-with-backoff if Ollama is momentarily
   overloaded.
5. **Single-process backend, no horizontal scaling story.** Fine for a
   take-home review; would need the usual (stateless backend + managed
   Postgres + a model-serving tier that can scale independently) for real
   traffic.

## Project layout

```
backend/    Express + TypeScript API, Postgres/pgvector access, Ollama client
frontend/   Next.js (App Router) + Tailwind
docker-compose.yml   One command to run the whole stack locally
ai-docs/    AI setup used to build this (see below)
```

## AI setup

See `ai-docs/CLAUDE.md` for the operating rules given to the AI assistant
that built this, and `ai-docs/AI_MISTAKES.md` for a concrete example of the
AI being wrong and how it was caught.

## DocLens UI (frontend redesign)

The frontend is a Next.js + TypeScript + Tailwind app: landing page (`/`), split-screen auth (`/login`, `/signup`) and a three-panel workspace (`/workspace`: library, chat, evidence/PDF preview). Light/dark/system themes use semantic CSS-variable tokens; motion is CSS-only and disabled under `prefers-reduced-motion`.

### What the UI does not do (backend limits, not hidden)
- **No version history**: replacing a document hard-deletes the old version, by design.
- **Upload stages**: only real byte progress ("Uploading"), then one indeterminate "Processing" state until the backend returns. There are no sub-stages like "embedding 3/10".
- **No passage highlighting** in the PDF: citations carry document, page and a trimmed excerpt, not coordinates. The preview jumps to the page only.
- **PDF preview** is a browser-embedded viewer (limited on iOS) and may be unavailable on the free host because its disk is ephemeral.
- **Retrieved vs cited**: the backend returns the top-6 passages even if the answer doesn't use them; the UI marks which were actually cited as `[n]`.
- Questions search all of a user's ready documents (no per-document scoping).
- Suggested questions are generic static prompts.

### Verification status
Typecheck and `next build` ran on Render's builder and succeeded. No automated tests, accessibility audit, or visual/device checks (320–1440px) have been run, so responsive and contrast behaviour is by design, not verified. The CI workflow (`.github/workflows/ci.yml`) runs typecheck and build for both apps.
