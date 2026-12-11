"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, ThemePref } from "@/lib/theme";
import { cn } from "@/lib/cn";

const options: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light theme", Icon: Sun },
  { value: "system", label: "System theme", Icon: Monitor },
  { value: "dark", label: "Dark theme", Icon: Moon },
];

export function ThemeToggle({ className }: { className?: string }) {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" className={cn("inline-flex rounded-md border border-line bg-surface p-0.5", className)}>
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={pref === value}
          aria-label={label}
          onClick={() => setPref(value)}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-[5px] transition duration-fast md:h-7 md:w-7",
            pref === value ? "bg-raised text-fg" : "text-muted hover:text-fg"
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
