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
import { chatStream, embed } from "../services/ollama";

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

// Server-Sent Events: streams the answer token-by-token, then a final
// "citations" event with the chunks actually used, then "done".
router.post("/ask", async (req: AuthedRequest, res) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "conversationId and question are required" });
  }
  const { conversationId, question } = parsed.data;

  const convo = await getConversationForUser(req.userId!, conversationId);
  if (!convo) return res.status(404).json({ error: "Conversation not found" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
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
      const msg =
        "I don't have any documents to search yet (or none matched closely enough). Upload a document first, then ask again.";
      send("token", { content: msg });
      await insertMessage({
        userId: req.userId!,
        conversationId,
        role: "assistant",
        content: msg,
        citations: [],
      });
      send("citations", []);
      send("done", {});
      return res.end();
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

    let fullAnswer = "";
    for await (const token of chatStream([
      { role: "system", content: systemPrompt },
      { role: "user", content: question },
    ])) {
      fullAnswer += token;
      send("token", { content: token });
    }

    const citations = matches.map((m, i) => ({
      index: i + 1,
      documentId: m.document_id,
      documentName: m.display_name,
      pageNumber: m.page_number,
      excerpt: m.content.slice(0, 280),
      similarity: Number(m.similarity.toFixed(3)),
    }));

    await insertMessage({
      userId: req.userId!,
      conversationId,
      role: "assistant",
      content: fullAnswer,
      citations,
    });

    send("citations", citations);
    send("done", {});
    res.end();
  } catch (err) {
    send("error", { message: err instanceof Error ? err.message : "Something went wrong" });
    res.end();
  }
});

export default router;
