"use client";

import { DragEvent, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FileUp, Loader2, RotateCw, X } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import type { DocumentSummary, UploadItem } from "@/lib/types";
import { uploadWithProgress } from "@/lib/api";
import { cn } from "@/lib/cn";

const MAX = 25 * 1024 * 1024;
const fmt = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

export function UploadDialog({
  open, onClose, documents, onDone,
}: { open: boolean; onClose: () => void; documents: DocumentSummary[]; onDone: () => void }) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const patch = (id: string, p: Partial<UploadItem>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function run(item: UploadItem) {
    patch(item.id, { phase: "uploading", progress: 0, error: undefined });
    const url = item.replaceDocumentId ? `/api/documents/${item.replaceDocumentId}/versions` : "/api/documents";
    try {
      await uploadWithProgress(url, item.file, (f, all) => patch(item.id, { progress: f, phase: all ? "processing" : "uploading" }));
      patch(item.id, { phase: "ready", progress: 1 });
      onDone();
    } catch (e) {
      patch(item.id, { phase: "failed", error: e instanceof Error ? e.message : "Upload failed" });
    }
  }

  function add(files: FileList | File[]) {
    const bad: string[] = [];
    const next: UploadItem[] = [];
    for (const file of Array.from(files)) {
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { bad.push(`${file.name}: only PDF files are supported`); continue; }
      if (file.size > MAX) { bad.push(`${file.name}: larger than 25 MB`); continue; }
      if (file.size === 0) { bad.push(`${file.name}: file is empty`); continue; }
      next.push({ id: crypto.randomUUID(), name: file.name, size: file.size, phase: "uploading", progress: 0, file });
    }
    setRejected(bad);
    // Same-name duplicate: pause and ask (replace vs keep both) instead of guessing.
    const ready = next.filter((n) => !documents.some((d) => d.display_name === n.name || d.original_filename === n.name));
    const dupes = next.filter((n) => !ready.includes(n)).map((n) => ({ ...n, phase: "failed" as const, error: "dup" }));
    setItems((xs) => [...dupes, ...next.filter((n) => ready.includes(n)), ...xs]);
    ready.forEach(run);
  }

  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); };
  const existing = (name: string) => documents.find((d) => d.display_name === name || d.original_filename === name);
  const busy = items.some((i) => i.phase === "uploading" || i.phase === "processing");

  return (
    <Dialog open={open} onClose={() => (busy ? undefined : onClose())} title="Upload documents" side="center">
      <div className="space-y-4 p-4">
        <div role="button" tabIndex={0} aria-label="Choose PDF files to upload"
          onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.current?.click())}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
          className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center transition duration-fast", over ? "border-accent bg-accent-soft" : "border-line hover:bg-raised")}>
          <FileUp className="h-6 w-6 text-accent" aria-hidden="true" />
          <p className="text-sm font-medium">Drop PDFs here or tap to choose</p>
          <p className="text-xs text-muted">PDF only · up to 25 MB each</p>
          <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
        </div>

        {rejected.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
            {rejected.map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}

        {items.length > 0 && (
          <ul className="space-y-2" aria-live="polite">
            {items.map((it) => (
              <li key={it.id} className="rounded-md border border-line p-3">
                <div className="flex items-center gap-2">
                  {it.phase === "ready" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                    : it.phase === "failed" ? <AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                    : <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted" aria-hidden="true" />}
                  <span className="min-w-0 flex-1 truncate text-sm">{it.name}</span>
                  <span className="font-mono text-[11px] text-muted">{fmt(it.size)}</span>
                  {it.phase !== "uploading" && it.phase !== "processing" && (
                    <button onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))} aria-label={`Dismiss ${it.name}`} className="flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-raised"><X className="h-4 w-4" aria-hidden="true" /></button>
                  )}
                </div>

                {it.phase === "uploading" && (
                  <div className="mt-2"><div role="progressbar" aria-valuenow={Math.round(it.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${it.name}`} className="h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full bg-accent transition-[width] duration-fast" style={{ width: `${it.progress * 100}%` }} /></div>
                    <p className="mt-1 font-mono text-[11px] text-muted">Uploading {Math.round(it.progress * 100)}%</p></div>
                )}
                {it.phase === "processing" && (
                  <div className="mt-2"><div className="h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full w-1/3 animate-pulse bg-accent/70" /></div>
                    <p className="mt-1 font-mono text-[11px] text-muted">Processing: reading, splitting and embedding. This can take a while.</p></div>
                )}
                {it.phase === "ready" && <p className="mt-1 text-xs text-success">Ready to ask questions.</p>}
                {it.phase === "failed" && it.error === "dup" && (
                  <div className="mt-2 space-y-2">
                    <p className="text-sm">A document named “{it.name}” already exists.</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="primary" onClick={() => { const d = existing(it.name)!; const n = { ...it, replaceDocumentId: d.id, error: undefined }; patch(it.id, n); run(n); }}>Replace it (old version is deleted)</Button>
                      <Button size="sm" onClick={() => { const n = { ...it, error: undefined }; patch(it.id, n); run(n); }}>Keep both</Button>
                    </div>
                  </div>
                )}
                {it.phase === "failed" && it.error !== "dup" && (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p role="alert" className="text-sm text-danger">{it.error}</p>
                    <Button size="sm" onClick={() => run(it)}><RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
