"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Theme } from "@/lib/types";

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: "dark", toggle: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    // One-time read of a browser-only API (localStorage) that cannot run
    // during SSR, so it can't be a lazy useState initializer without
    // causing a server/client render mismatch. There is no external event
    // to subscribe to here — this is a legitimate one-shot hydration read.
    const stored = localStorage.getItem("banglatype:theme") as Theme | null;
    const initial = stored ?? "dark";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(initial);
    document.documentElement.classList.toggle("light", initial === "light");
  }, []);

  function toggle() {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("banglatype:theme", next);
      document.documentElement.classList.toggle("light", next === "light");
      return next;
    });
  }

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}
