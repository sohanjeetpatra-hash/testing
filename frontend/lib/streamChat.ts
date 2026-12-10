import type { Citation } from "./types";

// EventSource only supports GET, and this request needs a JSON body, so we
// parse the SSE wire format by hand over a POST fetch's streamed body.
export async function streamAsk(
  conversationId: string,
  question: string,
  handlers: {
    onToken: (content: string) => void;
    onCitations: (citations: Citation[]) => void;
    onError: (message: string) => void;
    onDone: () => void;
  }
) {
  const res = await fetch("/api/chat/ask", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversationId, question }),
  });

  if (!res.ok || !res.body) {
    handlers.onError(`Request failed (${res.status})`);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const block of events) {
      const lines = block.split("\n");
      let eventName = "message";
      let dataLine = "";
      for (const line of lines) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        if (line.startsWith("data:")) dataLine = line.slice(5).trim();
      }
      if (!dataLine) continue;
      const data = JSON.parse(dataLine);

      if (eventName === "token") handlers.onToken(data.content);
      else if (eventName === "citations") handlers.onCitations(data);
      else if (eventName === "error") handlers.onError(data.message);
      else if (eventName === "done") handlers.onDone();
    }
  }
}
