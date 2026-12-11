import type { Config } from "tailwindcss";

// Every colour is a semantic token backed by a CSS variable (see globals.css),
// so light/dark/system themes switch by swapping variables, not classes.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: token("bg"),
        surface: token("surface"),
        raised: token("raised"),
        line: token("line"),
        fg: token("fg"),
        muted: token("muted"),
        accent: token("accent"),
        "accent-fg": token("accent-fg"),
        "accent-soft": token("accent-soft"),
        success: token("success"),
        warn: token("warn"),
        danger: token("danger"),
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "ui-serif", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { sm: "6px", md: "8px", lg: "12px" },
      boxShadow: {
        pop: "0 8px 30px -8px rgb(0 0 0 / 0.35), 0 0 0 1px rgb(var(--line) / 1)",
        soft: "0 1px 2px rgb(0 0 0 / 0.06)",
      },
      transitionTimingFunction: { out: "cubic-bezier(0.22, 1, 0.36, 1)" },
      transitionDuration: { fast: "150ms", base: "220ms", slow: "320ms" },
      keyframes: {
        rise: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        fade: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideRight: { from: { transform: "translateX(100%)" }, to: { transform: "none" } },
        slideLeft: { from: { transform: "translateX(-100%)" }, to: { transform: "none" } },
        slideUp: { from: { transform: "translateY(100%)" }, to: { transform: "none" } },
        shimmer: { "0%": { backgroundPosition: "200% 0" }, "100%": { backgroundPosition: "-200% 0" } },
        dot: { "0%,80%,100%": { opacity: "0.25" }, "40%": { opacity: "1" } },
        drift: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
      },
      animation: {
        rise: "rise 320ms cubic-bezier(0.22,1,0.36,1) both",
        fade: "fade 220ms ease-out both",
        "slide-right": "slideRight 280ms cubic-bezier(0.22,1,0.36,1) both",
        "slide-left": "slideLeft 280ms cubic-bezier(0.22,1,0.36,1) both",
        "slide-up": "slideUp 300ms cubic-bezier(0.22,1,0.36,1) both",
        shimmer: "shimmer 1.6s linear infinite",
        dot: "dot 1.2s ease-in-out infinite",
        drift: "drift 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
