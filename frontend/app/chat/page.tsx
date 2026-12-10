"use client";

import { useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { CitationChip } from "@/components/CitationChip";
import { api } from "@/lib/api";
import { streamAsk } from "@/lib/streamChat";
import type { ChatMessage, Conversation } from "@/lib/types";

function ChatContent() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function loadConversations() {
    const list = await api.listConversations();
    setConversations(list);
    return list;
  }

  async function startNewConversation() {
    const convo = await api.createConversation();
    setConversations((prev) => [convo, ...prev]);
    setActiveId(convo.id);
    setMessages([]);
  }

  useEffect(() => {
    loadConversations().then(async (list) => {
      if (list.length > 0) {
        setActiveId(list[0].id);
      } else {
        await startNewConversation();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeId) return;
    api.listMessages(activeId).then((rows) => {
      setMessages(
        rows.map((r) => ({ id: r.id, role: r.role, content: r.content, citations: r.citations }))
      );
    });
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend() {
    const question = input.trim();
    if (!question || !activeId || streaming) return;
    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
    setStreaming(true);

    await streamAsk(activeId, question, {
      onToken: (content) => {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            ...next[next.length - 1],
            content: next[next.length - 1].content + content,
          };
          return next;
        });
      },
      onCitations: (citations) => {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { ...next[next.length - 1], citations };
          return next;
        });
      },
      onError: (message) => setError(message),
      onDone: () => setStreaming(false),
    });
    setStreaming(false);
  }

  return (
    <div>
      <Navbar />
      <main className="mx-auto flex h-[calc(100vh-73px)] max-w-5xl gap-4 px-6 py-6">
        <aside className="w-56 shrink-0 space-y-2 overflow-y-auto">
          <button
            onClick={startNewConversation}
            className="w-full rounded-md bg-brand-600 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + New chat
          </button>
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              className={`block w-full truncate rounded-md px-3 py-2 text-left text-sm ${
                c.id === activeId ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {c.title}
            </button>
          ))}
        </aside>

        <section className="flex flex-1 flex-col rounded-xl border border-slate-200 bg-white">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
            {messages.length === 0 && (
              <p className="text-center text-sm text-slate-400">
                Ask a question about your uploaded documents.
              </p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
                <div
                  className={`inline-block max-w-[80%] rounded-xl px-4 py-2 text-sm ${
                    m.role === "user" ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-800"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content || (streaming && i === messages.length - 1 ? "…" : "")}</p>
                </div>
                {m.role === "assistant" && m.citations && m.citations.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {m.citations.map((c) => (
                      <CitationChip key={c.index} citation={c} />
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
          {error && <p className="px-6 pb-2 text-sm text-red-600">{error}</p>}
          <div className="flex gap-2 border-t border-slate-200 px-4 py-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask something about your documents…"
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button
              onClick={handleSend}
              disabled={streaming || !input.trim()}
              className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function ChatPage() {
  return (
    <RequireAuth>
      <ChatContent />
    </RequireAuth>
  );
}
