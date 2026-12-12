# Demo narration script (about 3 to 4 minutes)

Read this aloud over the automated recording (`demo/`, GitHub Actions artifact `doclens-demo`). Each block matches a caption in the video. Change any wording so it sounds like you.

## 1. Intro (0:00)
"This is DocLens, a chat-with-your-documents app. You upload PDFs, ask questions, and every answer comes with citations to the page it was drawn from. It is built with Next.js and Tailwind on the front end and Express and Postgres with pgvector on the back end."

## 2. Sign up (0:20)
"I'll create an account. Authentication uses an httpOnly cookie, and every database query is scoped to my user id, so documents are private to each account."

## 3. Upload (0:40)
"I'm uploading a two-page sample contract. The backend reads it page by page, splits each page into overlapping passages so every passage keeps its page number, embeds them, and stores the vectors. The status goes from uploading to processing to ready."

## 4. First question and a citation (1:10)
"I ask for the monthly platform fee. The answer is USD 2,400 with a numbered citation. When I open it, I see the document, the page and the exact retrieved passage. I can check the claim instead of trusting the model."

## 5. A second question (1:50)
"Now the liability cap. This is where I caught a real mistake during testing: one answer said the cap covers fees in the 12 months before termination, but the contract says before the claim. The citation made that easy to spot. I recorded it as the 'AI was wrong' example in my AI docs."

## 6. Something not in the document (2:20)
"I ask for the company's headquarters address, which isn't in the file. The model is instructed to say so rather than guess. The app also labels retrieved passages honestly, so it never presents unrelated text as support."

## 7. Hard delete (2:50)
"Now I delete the document. This is a real hard delete: the file, every text chunk and every vector are removed, not just hidden."

## 8. The decision I'd defend hardest (3:15)
"The decision I'd defend hardest is hard delete with no grace period. Retrieval can only surface text that still exists, so deleting must remove the vectors too. A soft delete would leave a person's private content searchable after they believe it is gone. The cost is that a mistaken delete can't be undone, and I accept that, with a confirmation dialog as the safeguard.

"Replacing a document works the same way: once the new version is ready, the old version's chunks and files are purged, so answers never mix old and new text."

## 9. Close (3:40)
"What I left out: version history, per-document scoping and highlighting the passage inside the PDF. The biggest risks are the free-tier hosting, which sleeps and loses uploaded files on restart, and small models that can still misread a source. That's why the source is always one tap away."
