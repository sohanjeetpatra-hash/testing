"use client";

import { useState } from "react";
import { FileText, Quote } from "lucide-react";
import { cn } from "@/lib/cn";

// Interactive illustration of the real citation interaction. The content is
// sample text written for this illustration and is labelled as such — it is not
// product output, a customer, or a statistic.
const SOURCES = [
  { id: 1, doc: "Sample-contract.pdf", page: 3, text: "Either party may terminate this agreement with thirty (30) days' written notice to the other party." },
  { id: 2, doc: "Sample-contract.pdf", page: 7, text: "Fees paid for the current billing period are non-refundable upon termination." },
];

export function Preview() {
  const [active, setActive] = useState(1);
  const src = SOURCES.find((s) => s.id === active)!;
  return (
    <figure className="relative">
      <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-line" /><span className="h-2.5 w-2.5 rounded-full bg-line" /><span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="ml-3 font-mono text-[11px] text-muted">DocLens — illustration</span>
        </div>
        <div className="grid md:grid-cols-[1.25fr_1fr]">
          <div className="space-y-4 p-5 text-sm">
            <div className="ml-auto w-fit max-w-[85%] rounded-lg bg-accent px-3.5 py-2 text-accent-fg">What are the termination terms?</div>
            <p className="leading-relaxed text-fg/90">
              Either side can end the agreement with 30 days&apos; written notice
              <CiteBtn n={1} active={active} onPick={setActive} />. Fees for the current billing period are not refunded
              <CiteBtn n={2} active={active} onPick={setActive} />.
            </p>
            <p className="text-xs text-muted">Select a citation to read the passage it came from.</p>
          </div>
          <div className="border-t border-line bg-raised/50 p-5 md:border-l md:border-t-0" aria-live="polite">
            <p className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-muted"><FileText className="h-3.5 w-3.5" aria-hidden="true" />{src.doc} · p. {src.page}</p>
            <blockquote key={src.id} className="animate-fade border-l-2 border-accent pl-3 text-sm leading-relaxed"><Quote className="mb-1 h-3.5 w-3.5 text-accent" aria-hidden="true" />{src.text}</blockquote>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted">Illustration with sample text, not real output.</figcaption>
    </figure>
  );
}

function CiteBtn({ n, active, onPick }: { n: number; active: number; onPick: (n: number) => void }) {
  return (
    <button onClick={() => onPick(n)} aria-pressed={active === n} aria-label={`Citation ${n}`}
      className={cn("mx-0.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded px-1 font-mono text-[11px] transition duration-fast",
        active === n ? "bg-accent text-accent-fg" : "bg-accent-soft text-accent hover:bg-accent/20")}>
      {n}
    </button>
  );
}
