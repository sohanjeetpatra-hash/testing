"use client";

import { useMemo, useState } from "react";
import { FileText, Loader2, AlertCircle, Plus, Search, Trash2, Upload, MessageSquare, LogOut } from "lucide-react";
import type { Conversation, DocumentSummary } from "@/lib/types";
import { Skeleton } from "@/components/ui/Skeleton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/cn";

export function Sidebar({
  documents, loadingDocs, conversations, activeConversationId, activeDocumentId, email,
  onNewChat, onUpload, onOpenDocument, onDeleteDocument, onOpenConversation, onLogout,
}: {
  documents: DocumentSummary[]; loadingDocs: boolean; conversations: Conversation[];
  activeConversationId: string | null; activeDocumentId?: string; email: string;
  onNewChat: () => void; onUpload: () => void; onOpenDocument: (d: DocumentSummary) => void;
  onDeleteDocument: (d: DocumentSummary) => void; onOpenConversation: (c: Conversation) => void; onLogout: () => void;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(
    () => documents.filter((d) => d.display_name.toLowerCase().includes(q.trim().toLowerCase())),
    [documents, q]
  );

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between px-4 pb-2 pt-4"><Logo /></div>
      <div className="space-y-2 px-3 pb-3">
        <button onClick={onNewChat} className="flex min-h-[44px] w-full items-center gap-2 rounded-md border border-line bg-bg px-3 text-sm font-medium transition hover:bg-raised active:scale-[0.98] md:min-h-[36px]">
          <Plus className="h-4 w-4 text-accent" aria-hidden="true" /> New chat
        </button>
        <button onClick={onUpload} className="flex min-h-[44px] w-full items-center gap-2 rounded-md bg-accent px-3 text-sm font-medium text-accent-fg transition hover:opacity-90 active:scale-[0.98] md:min-h-[36px]">
          <Upload className="h-4 w-4" aria-hidden="true" /> Upload PDF
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <h2 className="mb-1.5 mt-2 px-1 font-mono text-[11px] uppercase tracking-wider text-muted">Documents</h2>
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search documents" placeholder="Search documents"
            className="w-full rounded-md border border-line bg-bg py-2 pl-8 pr-2 text-[16px] outline-none placeholder:text-muted focus:border-accent md:text-sm" />
        </div>

        {loadingDocs ? (
          <div className="space-y-2" aria-label="Loading documents"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
        ) : documents.length === 0 ? (
          <p className="rounded-md border border-dashed border-line p-3 text-sm text-muted">No documents yet. Upload a PDF to start asking questions.</p>
        ) : filtered.length === 0 ? (
          <p className="px-1 text-sm text-muted">No documents match “{q}”.</p>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((d) => (
              <li key={d.id} className="group relative">
                <button onClick={() => onOpenDocument(d)} disabled={d.status !== "ready"}
                  aria-current={activeDocumentId === d.id}
                  className={cn("flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-2 py-1.5 pr-10 text-left transition hover:bg-raised md:min-h-[40px]",
                    activeDocumentId === d.id && "bg-raised", d.status !== "ready" && "cursor-default")}>
                  {d.status === "processing" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted" aria-hidden="true" />
                    : d.status === "failed" ? <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                    : <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{d.display_name}</span>
                    <span className="block font-mono text-[11px] text-muted">
                      {d.status === "ready" ? `v${d.version_number ?? 1} · ${d.page_count ?? "?"} pp` : d.status === "failed" ? "Failed" : "Processing"}
                    </span>
                  </span>
                </button>
                <button onClick={() => onDeleteDocument(d)} aria-label={`Delete ${d.display_name}`}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted opacity-100 transition hover:bg-danger/10 hover:text-danger md:opacity-0 md:focus:opacity-100 md:group-hover:opacity-100">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mb-1.5 mt-6 px-1 font-mono text-[11px] uppercase tracking-wider text-muted">Conversations</h2>
        {conversations.length === 0 ? (
          <p className="px-1 text-sm text-muted">Your conversations appear here.</p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((c) => (
              <li key={c.id}>
                <button onClick={() => onOpenConversation(c)} aria-current={activeConversationId === c.id}
                  className={cn("flex min-h-[44px] w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition hover:bg-raised md:min-h-[36px]", activeConversationId === c.id && "bg-raised")}>
                  <MessageSquare className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span className="truncate">{c.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-mono text-xs text-muted" title={email}>{email}</span>
          <button onClick={onLogout} aria-label="Log out" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-fg"><LogOut className="h-4 w-4" aria-hidden="true" /></button>
        </div>
        <ThemeToggle />
      </div>
    </div>
  );
}
