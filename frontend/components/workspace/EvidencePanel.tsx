"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FileText } from "lucide-react";
import type { EvidenceTarget } from "@/lib/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";

/**
 * Shows exactly what the backend returned for a citation (document, page,
 * excerpt) and, separately, the PDF itself. There are no text coordinates, so
 * the viewer jumps to the page but cannot highlight the passage.
 */
export function EvidencePanel({ target, onNavigate }: { target: EvidenceTarget | null; onNavigate: (i: number) => void }) {
  const [showPdf, setShowPdf] = useState(false);
  if (!target) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted">
        <FileText className="h-6 w-6" aria-hidden="true" />
        <p>Select a citation in an answer, or open a document, to see the source here.</p>
      </div>
    );
  }
  const sib = target.siblings ?? [];
  const pos = sib.findIndex((c) => c.index === target.index);
  const url = `${api.fileUrl(target.documentId)}${target.page ? `#page=${target.page}` : ""}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-1 border-b border-line p-4">
        <p className="truncate text-sm font-medium" title={target.documentName}>{target.documentName}</p>
        <p className="font-mono text-[11px] text-muted">
          {target.page != null ? `Page ${target.page}` : "Page unknown"}
          {target.similarity != null && ` · similarity ${target.similarity.toFixed(2)}`}
        </p>
        {sib.length > 1 && pos >= 0 && (
          <div className="flex items-center gap-1 pt-1">
            <button onClick={() => onNavigate(pos - 1)} disabled={pos === 0} aria-label="Previous source" className="flex h-9 w-9 items-center justify-center rounded-md border border-line hover:bg-raised disabled:opacity-40"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
            <span className="px-2 font-mono text-xs text-muted">Source {pos + 1} of {sib.length}</span>
            <button onClick={() => onNavigate(pos + 1)} disabled={pos === sib.length - 1} aria-label="Next source" className="flex h-9 w-9 items-center justify-center rounded-md border border-line hover:bg-raised disabled:opacity-40"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {target.excerpt && (
          <div className="p-4">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted">Retrieved passage</p>
            <blockquote key={`${target.documentId}-${target.index}`} className="animate-fade border-l-2 border-accent pl-3 text-sm leading-relaxed">{target.excerpt}{target.excerpt.length >= 279 && "…"}</blockquote>
            <p className="mt-2 text-xs text-muted">Excerpts are trimmed. The passage is not highlighted in the PDF.</p>
          </div>
        )}
        <div className="border-t border-line p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setShowPdf((s) => !s)} aria-expanded={showPdf} className="min-h-[44px] rounded-md border border-line px-3 text-sm hover:bg-raised md:min-h-[36px]">{showPdf ? "Hide PDF" : "Preview PDF"}</button>
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-3 text-sm text-accent hover:underline md:min-h-[36px]">Open{target.page ? ` at page ${target.page}` : ""} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>
          </div>
          {showPdf && (
            <div className="mt-3">
              <iframe key={url} src={url} title={`${target.documentName} preview`} loading="lazy" className={cn("h-[60dvh] w-full rounded-md border border-line bg-raised")} />
              <p className="mt-2 text-xs text-muted">If the preview is blank, your browser may not embed PDFs (common on iOS), or the stored file is no longer available on this free host. Use “Open” instead.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
