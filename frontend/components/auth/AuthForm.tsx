"use client";

import { FormEvent, useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, ShieldCheck, Quote, FileText } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/cn";

type Mode = "login" | "signup";

const copy = {
  login: { title: "Welcome back", sub: "Log in to ask questions of your documents.", cta: "Log in", alt: "No account yet?", altLink: "Create one", altHref: "/signup" },
  signup: { title: "Create your account", sub: "Your documents stay private to your account.", cta: "Create account", alt: "Already have an account?", altLink: "Log in", altHref: "/login" },
};

export function AuthForm({ mode }: { mode: Mode }) {
  const c = copy[mode];
  const router = useRouter();
  const { user, refresh } = useAuth();
  const emailId = useId(), passId = useId(), errId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");

  useEffect(() => {
    if (user && status === "idle") router.replace("/app");
  }, [user, status, router]);

  const emailInvalid = touched.email && !/^\S+@\S+\.\S+$/.test(email);
  const passInvalid = touched.password && password.length < (mode === "signup" ? 8 : 1);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched({ email: true, password: true });
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < (mode === "signup" ? 8 : 1)) return;
    setError(null);
    setStatus("loading");
    try {
      await (mode === "signup" ? api.signup(email, password) : api.login(email, password));
      setStatus("success");
      await refresh();
      router.push("/app");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  const field = "w-full rounded-md border bg-surface px-3 py-2.5 text-[16px] outline-none transition duration-fast placeholder:text-muted/70 focus:border-accent md:text-sm";

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel (desktop) */}
      <aside className="grain relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-accent/15 blur-3xl" aria-hidden="true" />
        <Link href="/" aria-label="DocLens home"><Logo /></Link>
        <div className="relative max-w-md">
          <h2 className="font-serif text-5xl leading-[1.05] tracking-tight">Every answer, <em className="text-accent">traced</em> to its source.</h2>
          <div className="mt-10 space-y-3 text-sm" aria-hidden="true">
            <div className="flex items-center gap-3 rounded-md border border-line bg-bg/60 p-3 animate-rise"><FileText className="h-4 w-4 text-muted" /><span className="font-mono text-xs text-muted">your-document.pdf · p. 4</span></div>
            <div className="ml-6 flex items-start gap-3 rounded-md border border-accent/40 bg-accent-soft p-3 animate-rise [animation-delay:120ms]"><Quote className="mt-0.5 h-4 w-4 shrink-0 text-accent" /><span className="text-fg/90">The exact passage behind an answer, one tap away.</span></div>
          </div>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-muted"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Documents are scoped to your account.</p>
      </aside>

      <main id="main" className="flex flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-10">
        <div className="flex items-center justify-between py-2">
          <Link href="/" aria-label="DocLens home" className="lg:invisible"><Logo /></Link>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <div key={mode} className="animate-rise">
            <h1 className="font-serif text-4xl tracking-tight">{c.title}</h1>
            <p className="mt-2 text-sm text-muted">{c.sub}</p>

            <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
              <div>
                <label htmlFor={emailId} className="mb-1.5 block text-sm font-medium">Email</label>
                <input id={emailId} type="email" inputMode="email" autoComplete="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  aria-invalid={emailInvalid} aria-describedby={emailInvalid ? `${emailId}-e` : undefined}
                  className={cn(field, emailInvalid ? "border-danger" : "border-line")} placeholder="you@example.com" />
                {emailInvalid && <p id={`${emailId}-e`} className="mt-1.5 text-xs text-danger">Enter a valid email address.</p>}
              </div>
              <div>
                <label htmlFor={passId} className="mb-1.5 block text-sm font-medium">Password</label>
                <div className="relative">
                  <input id={passId} type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} required value={password}
                    onChange={(e) => setPassword(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    aria-invalid={passInvalid} aria-describedby={`${passId}-h`}
                    className={cn(field, "pr-12", passInvalid ? "border-danger" : "border-line")} />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
                    className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-fg">
                    {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                <p id={`${passId}-h`} className={cn("mt-1.5 text-xs", passInvalid ? "text-danger" : "text-muted")}>
                  {mode === "signup" ? "At least 8 characters." : passInvalid ? "Enter your password." : " "}
                </p>
              </div>

              <div id={errId} role="alert" aria-live="assertive">
                {error && <p className="animate-fade rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
              </div>

              <Button type="submit" variant="primary" size="lg" className="w-full" loading={status === "loading"} disabled={status === "success"}>
                {status === "success" ? (<><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Signed in</>) : status === "loading" ? "Please wait…" : c.cta}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              {c.alt}{" "}
              <Link href={c.altHref} className="font-medium text-accent underline-offset-4 hover:underline">{c.altLink}</Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
