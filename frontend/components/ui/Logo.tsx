import { cn } from "@/lib/cn";

// DocLens mark: a page whose folded corner frames a lens — "documents, in focus".
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("h-7 w-7", className)}>
      <path d="M7 3.5h11.5L25 10v16a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 5 26V6A2.5 2.5 0 0 1 7 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M18.5 3.5V8a2 2 0 0 0 2 2H25" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="14.5" cy="18.5" r="4.2" stroke="rgb(var(--accent))" strokeWidth="1.8" />
      <path d="m17.6 21.6 3 3" stroke="rgb(var(--accent))" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-fg", className)}>
      <LogoMark />
      <span className="text-[1.05rem] font-semibold tracking-tight">DocLens</span>
    </span>
  );
}
