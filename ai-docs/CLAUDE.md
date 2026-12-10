# Operating rules for this build

This project was built end-to-end with an AI coding agent (Claude). These
were the standing rules it was given, equivalent to a `CLAUDE.md`/Cursor
rules file for the repo.

## Non-negotiable product requirements (from the brief's "what early users
told us")

1. Every answer must cite which document and page it came from. No citation,
   no claim — the system prompt forces the model to only use the numbered,
   retrieved excerpts and to say "I don't know" rather than guess.
2. A document belongs to exactly one user. No code path may read, embed,
   search, or serve another user's file or chunks — every query in
   `backend/src/db/queries.ts` must filter by `user_id`, with no exceptions,
   and no other file in the backend may query `documents`, `document_versions`,
   or `chunks` directly.
3. Replacing a document must make the old version's content permanently
   unreachable — not just excluded from search results, but actually deleted
   (DB rows + vector rows + the file on disk) — as soon as the new version
   is confirmed ready.
4. Deleting a document must be a real, hard delete, immediately. No soft
   delete, no "trash" with a retention window.
5. Build for documents the reviewer hasn't shown us — assume PDFs with
   tables, assume documents the user didn't author themselves. Don't
   silently drop content (e.g. tables) without saying so in the README.

## Engineering rules

- TypeScript everywhere, Next.js + Tailwind frontend, Express backend (given
  stack).
- No ready-made "chat with your docs" product, library, or SaaS — RAG
  pipeline built from primitives (`pdfjs-dist`, raw SQL + `pg`, `pgvector`,
  Ollama's HTTP API directly). Using a library for one *piece* (a PDF parser,
  a Postgres driver) is fine; using something that already does
  retrieval-augmented chat for you is not.
- Fully local AI: no third-party LLM/embedding API, no API key in the repo or
  required to run it. Secrets (JWT_SECRET) only ever come from environment
  variables, never committed — `.env.example` documents what's needed,
  `.env` is gitignored.
- Favor an architecture that's obviously correct over one that's clever:
  e.g. synchronous ingestion (the upload request blocks until the document
  is actually searchable) instead of a job queue, because it means there is
  no state where the UI claims "ready" but the document silently isn't.
- Every shortcut or thing left out must be named in the README with the
  reason, not left for the reviewer to discover.

## Prompting notes

The ingestion and RAG prompt design went through a few explicit iterations
driven by the brief's quoted user feedback, each enforced as a concrete
engineering constraint rather than left as a prompt-only instruction:

- "I need to see where each answer came from" → **chunk per-page, never
  across a page boundary**, so page numbers in citations are always exactly
  right, even at the cost of occasionally splitting a paragraph.
- "A wrong answer is worse than no answer" → the chat system prompt
  explicitly tells the model to refuse rather than guess when the retrieved
  excerpts don't contain the answer, and the UI shows "no documents matched
  closely enough" as a distinct state from a normal answer.
- "I often upload a newer version... can't have answers from the old one" →
  this is not just a prompt instruction, it's enforced at the SQL level (the
  retrieval query joins on `documents.active_version_id`, so a superseded
  version's chunks are structurally unreachable, not just supposed to be
  filtered out by convention).

See `AI_MISTAKES.md` for a concrete case where the AI's own output didn't
live up to one of these rules, and how it was caught.
