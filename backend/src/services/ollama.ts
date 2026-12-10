// Thin client around the local Ollama HTTP API. Nothing here ever leaves the
// machine the containers run on: no external API calls, no third-party key.

const OLLAMA_URL = process.env.OLLAMA_URL || "http://ollama:11434";
const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "llama3.2:1b";
const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";

export async function embed(text: string): Promise<number[]> {
  const res = await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: EMBED_MODEL, prompt: text }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Ollama embeddings failed (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { embedding: number[] };
  return data.embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  // Ollama's /api/embeddings is single-prompt; we parallelize modestly to
  // keep ingestion of long PDFs from taking forever on CPU.
  const CONCURRENCY = 4;
  const results: number[][] = new Array(texts.length);
  let next = 0;
  async function worker() {
    while (next < texts.length) {
      const i = next++;
      results[i] = await embed(texts[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, texts.length) }, worker));
  return results;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

// Non-streaming by design: an earlier version of this streamed tokens over
// SSE through Next.js's next.config.mjs rewrite proxy, but that proxy path
// (browser -> Next -> Express, see next.config.mjs) has documented cases of
// buffering or cutting off streamed/chunked responses to an external
// destination, and we have no way to verify end-to-end streaming behavior
// against the actual deployment target before submitting. A single JSON
// response after the model finishes is less impressive but is not a
// guess — it degrades to "the user waits a couple extra seconds," never to
// "the answer silently never arrives."
export async function chat(messages: ChatMessage[]): Promise<string> {
  const res = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages,
      stream: false,
      options: { temperature: 0.2 },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Ollama chat failed (${res.status}): ${body}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  return data.message?.content ?? "";
}
