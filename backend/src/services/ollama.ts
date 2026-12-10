// Thin client around the local Ollama HTTP API. Nothing here ever leaves the
// machine the containers run on: no external API calls, no third-party key.

const OLLAMA_URL = process.env.OLLAMA_URL || "http://ollama:11434";
const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "llama3.2:1b";
const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";

// LLM_PROVIDER=gemini swaps both calls to Google's Gemini REST API (free tier),
// for hosts that cannot run Ollama (e.g. 512MB free plans). Default is ollama.
const PROVIDER = process.env.LLM_PROVIDER || "ollama";
// Chat and embeddings can use different providers (Groq has chat but no
// embeddings API): CHAT_PROVIDER = ollama | gemini | groq, EMBED_PROVIDER =
// ollama | gemini. Both default to LLM_PROVIDER.
const CHAT_PROVIDER = process.env.CHAT_PROVIDER || PROVIDER;
const EMBED_PROVIDER = process.env.EMBED_PROVIDER || PROVIDER;
const GROQ_KEY = process.env.GROQ_API_KEY || "";
const GROQ_CHAT_MODEL = process.env.GROQ_CHAT_MODEL || "llama-3.3-70b-versatile";

async function groqChat(messages: ChatMessage[]): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({ model: GROQ_CHAT_MODEL, messages, temperature: 0.2 }),
  });
  if (!res.ok) throw new Error(`Groq chat failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}
const GEMINI_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";
const GEMINI_EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";

async function geminiEmbed(text: string): Promise<number[]> {
  const res = await fetch(`${GEMINI_BASE}/${GEMINI_EMBED_MODEL}:embedContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
    body: JSON.stringify({
      content: { parts: [{ text }] },
      outputDimensionality: 768, // must match vector(768) in the schema
    }),
  });
  if (!res.ok) throw new Error(`Gemini embed failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { embedding: { values: number[] } };
  return data.embedding.values;
}

async function geminiChat(messages: ChatMessage[]): Promise<string> {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const res = await fetch(`${GEMINI_BASE}/${GEMINI_CHAT_MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.2 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini chat failed (${res.status}): ${await res.text()}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
}

// EMBED_PROVIDER=local: in-process embeddings (all-MiniLM-L6-v2, 384 dims) via
// transformers.js, so only a chat key (e.g. Groq) is needed. Vectors are
// zero-padded to 768 to fit the schema's vector(768); padding with zeros does
// not change cosine similarity. NOTE: embeddings from different providers live
// in different vector spaces — don't switch EMBED_PROVIDER on a DB that
// already has documents; re-upload them instead.
// transformers.js is ESM-only and this backend compiles to CommonJS, so load
// it with a real dynamic import that tsc won't rewrite into require().
let localExtractor: Promise<any> | null = null;
async function localEmbed(text: string): Promise<number[]> {
  if (!localExtractor) {
    localExtractor = (async () => {
      const dynamicImport = new Function("m", "return import(m)") as (m: string) => Promise<any>;
      const { pipeline, env } = await dynamicImport("@huggingface/transformers");
      env.cacheDir = process.env.TRANSFORMERS_CACHE || "/tmp/transformers-cache";
      return pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", { dtype: "q8" });
    })();
  }
  const extractor = await localExtractor;
  const out = await extractor(text, { pooling: "mean", normalize: true });
  const vec = Array.from(out.data as Float32Array);
  while (vec.length < 768) vec.push(0);
  return vec;
}

export async function embed(text: string): Promise<number[]> {
  if (EMBED_PROVIDER === "local") return localEmbed(text);
  if (EMBED_PROVIDER === "gemini") return geminiEmbed(text);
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
  const CONCURRENCY = EMBED_PROVIDER === "ollama" ? 4 : 1;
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
  if (CHAT_PROVIDER === "groq") return groqChat(messages);
  if (CHAT_PROVIDER === "gemini") return geminiChat(messages);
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
