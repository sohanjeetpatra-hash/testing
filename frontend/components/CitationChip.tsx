"use client";

import { useState } from "react";
import type { Citation } from "@/lib/types";

export function CitationChip({ citation }: { citation: Citation }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-200"
      >
        [{citation.index}] {citation.documentName}
        {citation.pageNumber != null ? `, p.${citation.pageNumber}` : ""}
      </button>
      {open && (
        <div className="absolute z-10 mt-1 w-72 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600 shadow-lg">
          <p className="mb-1 font-medium text-slate-800">
            {citation.documentName}
            {citation.pageNumber != null ? ` — page ${citation.pageNumber}` : ""}
          </p>
          <p className="line-clamp-6 whitespace-pre-wrap">{citation.excerpt}</p>
        </div>
      )}
    </div>
  );
}
