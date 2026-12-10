# Demo video — script

A script to record against, once the app is live (locally or deployed). I
can't open a browser or record a screen from where this was built, so this
is handed off as a checklist rather than a finished recording — follow it
on whatever device has the live URL open, record the screen, done.

## Demo (aim for ~90 seconds)

1. **Sign up** with a fresh email. Point out: no magic-link friction, you're
   straight into the dashboard.
2. **Upload a PDF** that has at least one table in it (a bank statement, an
   invoice, a spec sheet — anything with rows/columns). Narrate while it
   processes: "this is parsing per page, chunking per page so every
   citation can point at an exact page, and embedding locally — nothing
   about this file leaves the machine."
3. **Ask a question whose answer is in the document**, ideally one answer
   that lives inside the table you uploaded. When the answer comes back,
   click a citation chip open and show the excerpt + page number matching
   what's actually on that page.
4. **Ask a question the document can't answer** (something unrelated). Show
   that it says it doesn't know rather than making something up — this is
   the single most load-bearing behavior given "a wrong answer is worse
   than no answer" from the brief.
5. **Replace the document** with a edited/updated version (even a trivial
   edit), then re-ask the first question. Show the answer still comes back
   correctly and the citation still resolves — implicitly proving the old
   version's content isn't leaking into the answer.
6. **Delete** the document, then ask the same question again — show it
   now says there's nothing to search.

## The one decision to defend hardest

My pick, with the reasoning — swap this for whichever one you'd actually
defend if a reviewer pushes back on it:

> **Hard-deleting a superseded or removed document's chunks and file
> immediately, synchronously, rather than soft-deleting with a grace
> period.**
>
> Most production systems add a trash/undo window here as a safety net
> against accidental deletes. I didn't, on purpose: the brief's quoted user
> feedback was "when I delete something, I expect it to be gone" and "I
> can't have answers coming from the old one" — both stated as absolutes,
> not "eventually." A soft-delete-with-grace-period design is *objectively
> safer against user error*, but it means there's a window, however short,
> where a privacy-sensitive document a user believed was deleted is still
> sitting on disk and still vector-searchable if a background job hasn't
> swept it yet. Given this product's own stated users are explicitly
> trusting it with private documents they make real decisions from, I'd
> rather over-index on "deleted means deleted" and eat the UX cost of no
> undo button, than build in a lag between "the user asked for this to be
> gone" and "it's actually gone." I'd revisit this the moment the product
> adds any shared/team access, where an accidental hard delete affects
> more than one person.

Replace this section with your own words before recording — a reviewer
should hear your reasoning in your own voice, not mine read back to them.
