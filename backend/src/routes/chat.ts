import { Router } from "express";
import { z } from "zod";
import { AuthedRequest, requireAuth } from "../middleware/requireAuth";
import {
  createConversation,
  getConversationForUser,
  insertMessage,
  listConversations,
  listMessages,
  searchSimilarChunks,
} from "../db/queries";
import { chat, embed } from "../services/ollama";

const router = Router();
router.use(requireAuth);

const TOP_K = 6;

router.get("/conversations", async (req: AuthedRequest, res) => {
  res.json(await listConversations(req.userId!));
});

router.post("/conversations", async (req: AuthedRequest, res) => {
  const title = (req.body?.title as string) || "New chat";
  res.status(201).json(await createConversation(req.userId!, title));
});

router.get("/conversations/:id/messages", async (req: AuthedRequest, res) => {
  const convo = await getConversationForUser(req.userId!, req.params.id);
  if (!convo) return res.status(404).json({ error: "Conversation not found" });
  res.json(await listMessages(req.userId!, req.params.id));
});

const askSchema = z.object({
  conversationId: z.string().uuid(),
  question: z.string().min(1).max(4000),
});

// Plain JSON request/response (not streamed — see services/ollama.ts for
// why). Returns the full answer plus the citations it was built from in one
// response body.
router.post("/ask", async (req: AuthedRequest, res) => {
  try {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "conversationId and question are required" });
  }
  const { conversationId, question } = parsed.data;

  const convo = await getConversationForUser(req.userId!, conversationId);
  if (!convo) return res.status(404).json({ error: "Conversation not found" });

  await insertMessage({
    userId: req.userId!,
    conversationId,
    role: "user",
    content: question,
    citations: [],
  });

  const queryEmbedding = await embed(question);
  // Scoped to req.userId inside searchSimilarChunks — one user's question
  // can never retrieve another user's chunks, and a superseded document
  // version is excluded by the active_version_id join.
  const matches = await searchSimilarChunks(req.userId!, queryEmbedding, TOP_K);

  if (matches.length === 0) {
    const content =
      "I don't have any documents to search yet (or none matched closely enough). Upload a document first, then ask again.";
    const saved = await insertMessage({
      userId: req.userId!,
      conversationId,
      role: "assistant",
      content,
      citations: [],
    });
    return res.json({ message: { id: saved.id, role: "assistant", content, citations: [] } });
  }

  const contextBlock = matches
    .map(
      (m, i) =>
        `[${i + 1}] (document: "${m.display_name}", page ${m.page_number ?? "?"})\n${m.content}`
    )
    .join("\n\n");

  const systemPrompt = [
    "You are a careful assistant that answers questions ONLY using the numbered",
    "excerpts below, taken from the user's own uploaded documents.",
    "Cite the excerpt number in brackets, like [1], right after any claim that",
    "depends on it. If the excerpts don't contain the answer, say so plainly —",
    "do not guess or use outside knowledge. A wrong answer is worse than no answer.",
    "",
    contextBlock,
  ].join("\n");

  const answer = await chat([
    { role: "system", content: systemPrompt },
    { role: "user", content: question },
  ]);

  const citations = matches.map((m, i) => ({
    index: i + 1,
    documentId: m.document_id,
    documentName: m.display_name,
    pageNumber: m.page_number,
    excerpt: m.content.slice(0, 280),
    similarity: Number(m.similarity.toFixed(3)),
  }));

  const saved = await insertMessage({
    userId: req.userId!,
    conversationId,
    role: "assistant",
    content: answer,
    citations,
  });

  res.json({ message: { id: saved.id, role: "assistant", content: answer, citations } });
  } catch (err) {
    // Express 4 does not catch rejected promises: without this a failing model
    // provider crashes the whole process (seen as a 502 from the proxy).
    console.error("chat/ask failed:", err);
    if (!res.headersSent) {
      res.status(502).json({ error: "The AI provider failed to answer. Please try again." });
    }
  }
});

export default router;
