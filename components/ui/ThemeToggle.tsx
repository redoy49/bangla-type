"use client";

import { useTheme } from "@/components/ThemeProvider";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      className="w-9 h-9 flex items-center justify-center rounded-lg bg-surface-2/70 text-text-dim hover:bg-surface-2 hover:text-text transition-colors"
    >
      {theme === "dark" ? "☀" : "☾"}
    </button>
  );
}
