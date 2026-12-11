"use client";

import { ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export type DialogSide = "center" | "left" | "right" | "bottom";

const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';

const panel: Record<DialogSide, string> = {
  center: "relative max-h-[88dvh] w-full max-w-[30rem] rounded-lg animate-rise",
  left: "left-0 top-0 h-dvh w-[min(88vw,22rem)] animate-slide-left border-r",
  right: "right-0 top-0 h-dvh w-[min(100vw,26rem)] animate-slide-right border-l",
  bottom: "bottom-0 left-0 right-0 max-h-[85dvh] rounded-t-lg animate-slide-up border-t pb-[env(safe-area-inset-bottom)]",
};

/** Accessible modal / drawer / bottom sheet: focus trap, Esc to close, focus restore, scroll lock. */
export function Dialog({
  open, onClose, title, side = "center", children, hideTitle,
}: {
  open: boolean; onClose: () => void; title: string; side?: DialogSide; children: ReactNode; hideTitle?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? node)?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) { e.preventDefault(); return; }
      const a = items[0], b = items[items.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
      else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={cn("fixed inset-0 z-50", side === "center" && "flex items-center justify-center p-4")}>
      <div className="absolute inset-0 animate-fade bg-black/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(side === "center" ? "" : "fixed", "flex flex-col border border-line bg-surface shadow-pop outline-none", panel[side])}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className={cn("text-sm font-semibold", hideTitle && "sr-only")}>{title}</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-fg">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
