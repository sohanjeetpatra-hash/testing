"use client";

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";

export type ThemePref = "light" | "dark" | "system";
const KEY = "doclens-theme";

interface ThemeState {
  pref: ThemePref;
  resolved: "light" | "dark";
  setPref: (p: ThemePref) => void;
}
const ThemeContext = createContext<ThemeState | null>(null);

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Inline in <head> (see layout.tsx) so the right theme is applied before first paint.
export const themeInitScript = `(function(){try{var p=localStorage.getItem("${KEY}")||"system";var d=p==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;document.documentElement.dataset.theme=d;}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("dark");

  const apply = useCallback((p: ThemePref) => {
    const r = p === "system" ? systemTheme() : p;
    document.documentElement.dataset.theme = r;
    setResolved(r);
  }, []);

  useEffect(() => {
    let stored: ThemePref = "system";
    try {
      const s = localStorage.getItem(KEY);
      if (s === "light" || s === "dark" || s === "system") stored = s;
    } catch {}
    setPrefState(stored);
    apply(stored);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => stored === "system" && apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [apply]);

  const setPref = useCallback(
    (p: ThemePref) => {
      setPrefState(p);
      try { localStorage.setItem(KEY, p); } catch {}
      apply(p);
    },
    [apply]
  );

  return <ThemeContext.Provider value={{ pref, resolved, setPref }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
