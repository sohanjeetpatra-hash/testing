"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowUp, Check, Copy, RotateCw, FileText } from "lucide-react";
import type { ChatMessage, Citation } from "@/lib/types";
import { Markdown, citedNumbers } from "./Markdown";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";

const SUGGESTIONS = [
  "Summarize this document in a few bullet points.",
  "What are the key dates or deadlines mentioned?",
  "List any obligations or requirements, with the page for each.",
];

export function Chat({
  messages, loading, pending, error, hasDocuments, activeCitation, onSend, onRetry, onCite, onUpload,
}: {
  messages: ChatMessage[]; loading: boolean; pending: boolean; error: string | null; hasDocuments: boolean;
  activeCitation?: { id?: string; index?: number }; onSend: (q: string) => void; onRetry: () => void;
  onCite: (c: Citation, all: Citation[], messageId?: string) => void; onUpload: () => void;
}) {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, pending]);
  useEffect(() => {
    const el = area.current; if (!el) return;
    el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const q = text.trim();
    if (!q || pending) return;
    setText(""); onSend(q);
  }
  const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } };
  async function copy(id: string, t: string) {
    try { await navigator.clipboard.writeText(t); setCopied(id); setTimeout(() => setCopied(null), 1500); } catch {}
  }
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto" role="log" aria-live="polite" aria-label="Conversation">
        <div className="mx-auto w-full max-w-2xl px-4 py-6">
          {loading ? (
            <div className="space-y-4"><Skeleton className="ml-auto h-10 w-2/3" /><Skeleton className="h-24" /></div>
          ) : messages.length === 0 && !pending ? (
            <div className="flex animate-rise flex-col items-center pt-10 text-center sm:pt-20">
              <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Ask your documents</h1>
              <p className="mt-3 max-w-md text-sm text-muted">
                {hasDocuments ? "Answers come from your uploaded PDFs and cite the pages they were drawn from." : "Upload a PDF first, then ask questions about it."}
              </p>
              {hasDocuments ? (
                <div className="mt-8 flex w-full max-w-md flex-col gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => onSend(s)} className="min-h-[44px] rounded-md border border-line bg-surface px-4 py-2.5 text-left text-sm transition hover:border-accent/60 hover:bg-raised active:scale-[0.99]">{s}</button>
                  ))}
                </div>
              ) : (
                <div className="mt-8 flex w-full max-w-xs flex-col gap-2">
                  <Button variant="primary" onClick={onUpload}>Upload a PDF</Button>
                  <a href="/samples/northwind_customer_agreement_sample.pdf" download className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-line bg-surface px-4 text-sm hover:bg-raised">Download a sample PDF to try</a>
                </div>
              )}
            </div>
          ) : (
            <ul className="space-y-6">
              {messages.map((m, i) => {
                const cites = m.citations ?? [];
                const used = m.role === "assistant" ? citedNumbers(m.content, cites) : new Set<number>();
                const mid = m.id ?? `m${i}`;
                return (
                  <li key={mid} className="animate-rise">
                    {m.role === "user" ? (
                      <div className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-lg bg-accent px-3.5 py-2 text-sm text-accent-fg">{m.content}</div>
                    ) : (
                      <div>
                        <Markdown text={m.content} citations={cites} activeIndex={activeCitation?.id === mid ? activeCitation.index : undefined} onCite={(c) => onCite(c, cites, mid)} />
                        {cites.length > 0 && (
                          <div className="mt-3">
                            <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                              {used.size > 0 ? "Sources" : "No citation was made · passages retrieved (may not support the answer)"}
                            </p>
                            <ul className="flex flex-wrap gap-1.5">
                              {cites.map((c) => (
                                <li key={c.index}>
                                  <button onClick={() => onCite(c, cites, mid)} className={cn("inline-flex min-h-[36px] max-w-[16rem] items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition hover:bg-raised", used.has(c.index) ? "border-accent/50" : "border-line text-muted")}>
                                    <span className="font-mono text-accent">{c.index}</span><FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{c.documentName}</span>{c.pageNumber != null && <span className="font-mono">p.{c.pageNumber}</span>}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="mt-2 flex gap-1">
                          <button onClick={() => copy(mid, m.content)} aria-label="Copy answer" className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-fg">{copied === mid ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}</button>
                          {m === lastAssistant && !pending && <button onClick={onRetry} aria-label="Regenerate answer" className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-fg"><RotateCw className="h-4 w-4" aria-hidden="true" /></button>}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
              {pending && (
                <li aria-label="Generating answer" className="flex items-center gap-1.5 py-2 text-muted"><span className="h-1.5 w-1.5 animate-dot rounded-full bg-muted" /><span className="h-1.5 w-1.5 animate-dot rounded-full bg-muted [animation-delay:150ms]" /><span className="h-1.5 w-1.5 animate-dot rounded-full bg-muted [animation-delay:300ms]" /></li>
              )}
            </ul>
          )}
          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span className="flex-1">{error}</span>
              <button onClick={onRetry} className="font-medium underline underline-offset-2">Retry</button>
            </div>
          )}
          <div ref={end} />
        </div>
      </div>

      <form onSubmit={submit} className="border-t border-line bg-bg px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex w-full max-w-2xl items-end gap-2 rounded-lg border border-line bg-surface p-1.5 focus-within:border-accent">
          <label htmlFor="composer" className="sr-only">Ask a question about your documents</label>
          <textarea id="composer" ref={area} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
            placeholder={hasDocuments ? "Ask about your documents…" : "Upload a PDF to begin"} disabled={!hasDocuments}
            className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-[16px] outline-none placeholder:text-muted disabled:opacity-60 md:text-sm" />
          <button type="submit" disabled={!text.trim() || pending || !hasDocuments} aria-label="Send question"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-accent text-accent-fg transition hover:opacity-90 active:scale-95 disabled:opacity-40">
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mx-auto mt-1.5 max-w-2xl px-1 text-[11px] text-muted">Answers can be wrong. Check the cited source.</p>
      </form>
    </div>
  );
}
