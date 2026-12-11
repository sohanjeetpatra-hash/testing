"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Citation } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Numbers of citations actually referenced as [n] in the answer text. */
export function citedNumbers(text: string, citations: Citation[]): Set<number> {
  const valid = new Set(citations.map((c) => c.index));
  const found = new Set<number>();
  for (const m of text.matchAll(/\[(\d{1,2})\]/g)) {
    const n = Number(m[1]);
    if (valid.has(n)) found.add(n);
  }
  return found;
}

export function Markdown({
  text, citations, activeIndex, onCite,
}: {
  text: string; citations: Citation[]; activeIndex?: number; onCite: (c: Citation) => void;
}) {
  const valid = new Set(citations.map((c) => c.index));
  // Turn [n] (only for real retrieved passages) into a link we render as a chip.
  const source = text.replace(/\[(\d{1,2})\](?!\()/g, (full, n) => (valid.has(Number(n)) ? `[${n}](cite:${n})` : full));

  return (
    <div className="prose-doc">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url) => url}
        components={{
          a({ href, children }) {
            if (href?.startsWith("cite:")) {
              const n = Number(href.slice(5));
              const c = citations.find((x) => x.index === n);
              if (!c) return <>{children}</>;
              return (
                <button
                  type="button"
                  onClick={() => onCite(c)}
                  aria-label={`Source ${n}: ${c.documentName}${c.pageNumber != null ? `, page ${c.pageNumber}` : ""}`}
                  className={cn(
                    "mx-0.5 inline-flex h-[1.35rem] min-w-[1.35rem] -translate-y-px items-center justify-center rounded px-1 align-baseline font-mono text-[11px] no-underline transition duration-fast",
                    activeIndex === n ? "bg-accent text-accent-fg" : "bg-accent-soft text-accent hover:bg-accent/20"
                  )}
                >
                  {n}
                </button>
              );
            }
            return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
          },
          table: ({ children }) => <div className="table-wrap"><table>{children}</table></div>,
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
