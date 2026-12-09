"use client";

import { AnimatePresence, motion } from "motion/react";
import { LuMoon, LuSun } from "react-icons/lu";
import { useTheme } from "@/components/ThemeProvider";

export default function ThemeToggle() {
  const { theme, toggle } = useTheme();

  return (
    <motion.button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.88 }}
      className="w-9 h-9 flex items-center justify-center overflow-hidden rounded-full bg-surface border border-border text-text-dim hover:bg-surface-2 hover:text-accent transition-colors duration-200 cursor-pointer"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="flex items-center justify-center"
        >
          {theme === "dark" ? <LuSun size={16} /> : <LuMoon size={16} />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
