"use client";

import { AnimatePresence, motion } from "motion/react";
import { LuVolume2, LuVolumeX } from "react-icons/lu";

interface SoundToggleProps {
  enabled: boolean;
  onToggle: () => void;
}

export default function SoundToggle({ enabled, onToggle }: SoundToggleProps) {
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      aria-label={enabled ? "Mute keystroke sound" : "Enable keystroke sound"}
      aria-pressed={enabled}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.88 }}
      className="w-9 h-9 flex items-center justify-center overflow-hidden rounded-full bg-surface-2/70 text-text-dim hover:bg-surface-2 hover:text-accent transition-colors duration-200"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={enabled ? "on" : "off"}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className="flex items-center justify-center"
        >
          {enabled ? <LuVolume2 size={16} /> : <LuVolumeX size={16} />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}
