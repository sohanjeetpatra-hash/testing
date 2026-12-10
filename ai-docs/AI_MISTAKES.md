# Where the AI was wrong, and how it was caught

**Rule in `CLAUDE.md`:** "every query in `backend/src/db/queries.ts` must
filter by `user_id`, with no exceptions, and no other file in the backend
may query `documents`, `document_versions`, or `chunks` directly" — the
whole point being that there's exactly one file to audit for data-isolation
bugs.

**What the AI actually wrote:** in `backend/src/routes/documents.ts`, the
"replace a document" endpoint needed the current highest version number to
compute the next one. Instead of adding a function to `queries.ts`, it wrote:

```ts
async function currentVersionNumber(documentId: string): Promise<number> {
  const { pool } = await import("../db/pool");
  const { rows } = await pool.query(
    `SELECT version_number FROM document_versions WHERE document_id = $1 ORDER BY version_number DESC LIMIT 1`,
    [documentId]
  );
  return rows[0]?.version_number ?? 0;
}
```

a raw query straight against the pool, inside a route file, bypassing the
query layer entirely.

**Why it's a real problem, not just style:** it wasn't a privacy bug in this
one instance — `documentId` was already verified to belong to the requesting
user a few lines earlier via `getDocumentForUser`. But it broke the
*invariant* the architecture depends on: "every place that touches these
tables is in one file, so that file is the only place you need to review for
isolation bugs." The next person (human or AI) adding a feature under time
pressure has no reason to know that invariant has already quietly been
violated once, and copies the pattern. That's how a real leak eventually
gets introduced — not in the first bypass, but in the third one that nobody
flagged because the first one normalized it.

**How it was caught:** before writing up the architecture in the README
(specifically the line "every single query ... is in `backend/src/db/queries.ts`"),
the claim was checked against the actual code with:

```bash
grep -rn "import.*pool" backend/src/routes/
```

which surfaced the dynamic `import("../db/pool")` in `documents.ts` — i.e.
the README was about to assert something the code didn't actually do. That's
the general pattern worth naming: **treat every claim in the README as a
testable assertion about the code, and grep for the counterexample before
writing it down**, rather than trusting that the code matches the intended
design just because that was the instruction.

**Fix:** moved the query into `queries.ts` as `getLatestVersionNumber()`,
alongside every other table-touching function, and removed the inline
`pool` import from the route file. One function, one file, invariant
restored — see the current `backend/src/db/queries.ts` and
`backend/src/routes/documents.ts`.
