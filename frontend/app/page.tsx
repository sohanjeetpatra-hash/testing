import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Preview } from "@/components/landing/Preview";
import { Flow } from "@/components/landing/Flow";

const features = [
  { title: "Citations you can open", body: "Every answer points to the document and page it was drawn from, with the retrieved passage beside it." },
  { title: "Private to your account", body: "Documents, passages and conversations are scoped to your account in every query. Nothing is shared." },
  { title: "Newer versions replace older ones", body: "Upload a revised file and the previous version is removed once the new one is ready, so answers never come from stale text." },
  { title: "Deletion means deleted", body: "Deleting a document removes its file, passages and vectors immediately. There is no trash." },
];

const steps = [
  { title: "Read", body: "Text is extracted page by page, with best-effort handling for tables." },
  { title: "Split", body: "Each page is divided into overlapping passages so every one keeps its page number." },
  { title: "Match", body: "Your question is compared against passage embeddings to find the closest ones." },
  { title: "Answer", body: "The model is instructed to answer only from those passages and to say so when they fall short." },
];

export default function Landing() {
  return (
    <div className="relative">
      <header className="sticky top-0 z-30 border-b border-line/60 bg-bg/80 pt-[env(safe-area-inset-top)] backdrop-blur">
        <nav aria-label="Primary" className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="DocLens home"><Logo /></Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle className="hidden sm:inline-flex" />
            <Link href="/login" className="rounded-md px-3 py-2 text-sm text-muted hover:text-fg">Log in</Link>
            <Link href="/signup" className="rounded-md bg-accent px-3.5 py-2 text-sm font-medium text-accent-fg transition hover:opacity-90 active:scale-[0.97]">Get started</Link>
          </div>
        </nav>
      </header>

      <main id="main">
        <section>
          <div className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:pt-24">
            <h1 className="max-w-3xl animate-rise font-serif text-[2.6rem] leading-[1.05] tracking-tight sm:text-7xl">
              Your documents. Understood.
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-muted [animation-delay:80ms]">
              Ask questions in plain language and get answers grounded in your own files, each one traceable to the page it came from. Private to your account, with sources you can check.
            </p>
            <div className="mt-8 grid animate-rise gap-3 [animation-delay:160ms] sm:flex sm:items-center">
              <Link href="/signup" className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-accent px-6 text-base font-medium text-accent-fg transition hover:opacity-90 active:scale-[0.97]">
                Start using DocLens <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/login" className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-line bg-surface px-5 text-base hover:bg-raised">Log in</Link>
            </div>
            <div className="mt-14 animate-rise [animation-delay:240ms]"><Preview /></div>
          </div>
        </section>

        <section aria-labelledby="features" className="mx-auto max-w-6xl px-5 py-20">
          <h2 id="features" className="max-w-xl font-serif text-4xl tracking-tight sm:text-5xl">Built so you can check the work.</h2>
          <div className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {features.map(({ title, body }) => (
              <div key={title}>
                <div className="border-l-2 border-line pl-4"><h3 className="font-semibold">{title}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="how" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 id="how" className="max-w-xl font-serif text-4xl tracking-tight sm:text-5xl">How retrieval works.</h2>
            <div className="mt-10"><Flow /></div>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map(({ title, body }, i) => (
                <li key={title}>
                  <p className="font-mono text-xs text-muted">0{i + 1}</p>
                  <h3 className="mt-2 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-10 max-w-2xl text-sm leading-relaxed text-muted">
              A smaller model can still misread a passage, which is why the source is always one click away. You can run DocLens entirely on your own machine with local models, or point it at hosted model providers. Where it runs decides where your text is sent.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-24 text-center">
          <h2 className="mx-auto max-w-2xl font-serif text-4xl tracking-tight sm:text-5xl">Bring a document. Ask it anything.</h2>
          <Link href="/signup" className="mt-8 inline-flex min-h-[48px] items-center gap-2 rounded-md bg-accent px-6 font-medium text-accent-fg transition hover:opacity-90 active:scale-[0.97]">Create an account <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-sm text-muted">
          <Logo className="text-muted" />
          <ThemeToggle />
        </div>
      </footer>
    </div>
  );
}
