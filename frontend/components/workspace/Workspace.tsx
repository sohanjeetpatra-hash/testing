"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, PanelRight, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { useMediaQuery } from "@/lib/useMediaQuery";
import type { ChatMessage, Citation, Conversation, DocumentSummary, EvidenceTarget } from "@/lib/types";
import { Sidebar } from "./Sidebar";
import { Chat } from "./Chat";
import { EvidencePanel } from "./EvidencePanel";
import { UploadDialog } from "./UploadDialog";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

export function Workspace() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const wide = useMediaQuery("(min-width: 1024px)");
  const tablet = useMediaQuery("(min-width: 640px)");
  const sheetSide = tablet ? "right" : "bottom";
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [convId, setConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<EvidenceTarget | null>(null);
  const [active, setActive] = useState<{ id?: string; index?: number }>({});
  const [navOpen, setNavOpen] = useState(false);
  const [evOpen, setEvOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<DocumentSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const lastQ = useRef<string>("");

  const loadDocs = useCallback(async () => {
    try { setDocs(await api.listDocuments()); } catch (e) { if (e instanceof ApiError && e.status === 401) router.replace("/login"); }
    finally { setLoadingDocs(false); }
  }, [router]);
  const loadConvs = useCallback(async () => { try { setConvs(await api.listConversations()); } catch {} }, []);
  useEffect(() => { loadDocs(); loadConvs(); }, [loadDocs, loadConvs]);

  // Poll only while something is genuinely still processing server-side.
  useEffect(() => {
    if (!docs.some((d) => d.status === "processing")) return;
    const t = setInterval(loadDocs, 4000);
    return () => clearInterval(t);
  }, [docs, loadDocs]);

  const hasReady = docs.some((d) => d.status === "ready");

  function newChat() { setConvId(null); setMessages([]); setError(null); setEvidence(null); setActive({}); setNavOpen(false); }

  async function openConversation(c: Conversation) {
    setNavOpen(false); setConvId(c.id); setError(null); setEvidence(null); setActive({}); setLoadingMsgs(true);
    try {
      const rows = await api.listMessages(c.id);
      setMessages(rows.map((r) => ({ id: r.id, role: r.role, content: r.content, citations: Array.isArray(r.citations) ? r.citations : [] })));
    } catch { setError("Could not load this conversation."); setMessages([]); }
    finally { setLoadingMsgs(false); }
  }

  async function send(question: string, regenerate = false) {
    lastQ.current = question; setError(null); setPending(true);
    if (!regenerate) setMessages((m) => [...m, { role: "user", content: question }]);
    try {
      let id = convId;
      if (!id) {
        const c = await api.createConversation(question.slice(0, 60));
        id = c.id; setConvId(id); setConvs((cs) => [c, ...cs]);
      }
      const { message } = await api.ask(id, question);
      setMessages((m) => [...m, { id: message.id, role: "assistant", content: message.content, citations: message.citations }]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not get an answer. Please retry.");
    } finally { setPending(false); }
  }

  function cite(c: Citation, all: Citation[], messageId?: string) {
    setActive({ id: messageId, index: c.index });
    setEvidence({ documentId: c.documentId, documentName: c.documentName, page: c.pageNumber, excerpt: c.excerpt, index: c.index, similarity: c.similarity, siblings: all });
    setEvOpen(true);
  }
  function navigate(i: number) {
    const sib = evidence?.siblings; const c = sib?.[i]; if (!sib || !c) return;
    cite(c, sib, active.id);
  }
  function openDoc(d: DocumentSummary) {
    setNavOpen(false); setActive({});
    setEvidence({ documentId: d.id, documentName: d.display_name, page: 1 }); setEvOpen(true);
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteDocument(toDelete.id);
      if (evidence?.documentId === toDelete.id) setEvidence(null);
      setToDelete(null); await loadDocs();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Delete failed."); setToDelete(null); }
    finally { setDeleting(false); }
  }

  const sidebar = (
    <Sidebar documents={docs} loadingDocs={loadingDocs} conversations={convs} activeConversationId={convId} activeDocumentId={evidence?.documentId}
      email={user?.email ?? ""} onNewChat={newChat} onUpload={() => { setNavOpen(false); setUploadOpen(true); }} onOpenDocument={openDoc}
      onDeleteDocument={setToDelete} onOpenConversation={openConversation}
      onLogout={async () => { await logout(); router.replace("/login"); }} />
  );
  const evPanel = <EvidencePanel target={evidence} onNavigate={navigate} />;

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-72 shrink-0 border-r border-line md:block" aria-label="Library">{sidebar}</aside>

      <main id="main" className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line px-2 pt-[env(safe-area-inset-top)] md:hidden">
          <button onClick={() => setNavOpen(true)} aria-label="Open library" className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-raised"><Menu className="h-5 w-5" aria-hidden="true" /></button>
          <Logo />
          <button onClick={() => setEvOpen(true)} aria-label="Open sources" className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-raised"><PanelRight className="h-5 w-5" aria-hidden="true" /></button>
        </header>
        <div className="min-h-0 flex-1">
          <Chat messages={messages} loading={loadingMsgs} pending={pending} error={error} hasDocuments={hasReady} activeCitation={active}
            onSend={(q) => send(q)} onRetry={() => lastQ.current && send(lastQ.current, true)} onCite={cite} onUpload={() => setUploadOpen(true)} />
        </div>
      </main>

      {wide && (
        <aside className="w-96 shrink-0 border-l border-line bg-surface" aria-label="Sources">
          <div className="flex h-11 items-center border-b border-line px-4 font-mono text-[11px] uppercase tracking-wider text-muted">Evidence</div>
          <div className="h-[calc(100%-2.75rem)]">{evPanel}</div>
        </aside>
      )}

      <Dialog open={navOpen && !wide} onClose={() => setNavOpen(false)} title="Library" side="left" hideTitle><div className="h-full">{sidebar}</div></Dialog>
      <Dialog open={evOpen && !wide} onClose={() => setEvOpen(false)} title="Sources" side={sheetSide}>{evPanel}</Dialog>
      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} documents={docs} onDone={loadDocs} />

      <Dialog open={!!toDelete} onClose={() => !deleting && setToDelete(null)} title="Delete document?" side="center">
        <div className="space-y-4 p-4">
          <p className="text-sm">“{toDelete?.display_name}” will be permanently deleted along with its file, passages and vectors. This cannot be undone.</p>
          <div className="flex justify-end gap-2">
            <Button data-autofocus onClick={() => setToDelete(null)} disabled={deleting}>Cancel</Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete permanently</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
