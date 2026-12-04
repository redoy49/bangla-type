"use client";

import { memo, useMemo } from "react";
import { normalizeText, splitGraphemes } from "@/lib/engines/graphemeEngine";
import type { KeyboardMode } from "@/lib/types";

interface KeyDef {
  code: string;
  label: string;
  bijoyBase?: string;
  bijoyShift?: string;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { code: "KeyQ", label: "Q", bijoyBase: "ঙ", bijoyShift: "ং" },
    { code: "KeyW", label: "W", bijoyBase: "য", bijoyShift: "য়" },
    { code: "KeyE", label: "E", bijoyBase: "ড", bijoyShift: "ঢ" },
    { code: "KeyR", label: "R", bijoyBase: "প", bijoyShift: "ফ" },
    { code: "KeyT", label: "T", bijoyBase: "ট", bijoyShift: "ঠ" },
    { code: "KeyY", label: "Y", bijoyBase: "চ", bijoyShift: "ছ" },
    { code: "KeyU", label: "U", bijoyBase: "জ", bijoyShift: "ঝ" },
    { code: "KeyI", label: "I", bijoyBase: "হ", bijoyShift: "ঞ" },
    { code: "KeyO", label: "O", bijoyBase: "গ", bijoyShift: "ঘ" },
    { code: "KeyP", label: "P", bijoyBase: "ড়", bijoyShift: "ঢ়" },
  ],
  [
    { code: "KeyA", label: "A", bijoyBase: "ৃ", bijoyShift: "র্" },
    { code: "KeyS", label: "S", bijoyBase: "ু", bijoyShift: "ূ" },
    { code: "KeyD", label: "D", bijoyBase: "ি", bijoyShift: "ী" },
    { code: "KeyF", label: "F", bijoyBase: "া", bijoyShift: "অ" },
    { code: "KeyG", label: "G", bijoyBase: "্", bijoyShift: "।" },
    { code: "KeyH", label: "H", bijoyBase: "ব", bijoyShift: "ভ" },
    { code: "KeyJ", label: "J", bijoyBase: "ক", bijoyShift: "খ" },
    { code: "KeyK", label: "K", bijoyBase: "ত", bijoyShift: "থ" },
    { code: "KeyL", label: "L", bijoyBase: "দ", bijoyShift: "ধ" },
  ],
  [
    { code: "ShiftLeft", label: "Shift" },
    { code: "KeyZ", label: "Z", bijoyBase: "্র", bijoyShift: "্য" },
    { code: "KeyX", label: "X", bijoyBase: "ও", bijoyShift: "ৗ" },
    { code: "KeyC", label: "C", bijoyBase: "ে", bijoyShift: "ৈ" },
    { code: "KeyV", label: "V", bijoyBase: "র", bijoyShift: "ল" },
    { code: "KeyB", label: "B", bijoyBase: "ন", bijoyShift: "ণ" },
    { code: "KeyN", label: "N", bijoyBase: "স", bijoyShift: "ষ" },
    { code: "KeyM", label: "M", bijoyBase: "ম", bijoyShift: "শ" },
    { code: "Backspace", label: "⌫" },
  ],
];

// Reverse lookup for next-key hint in Bijoy mode
const BIJOY_CHAR_TO_KEY = new Map<string, { code: string; shift: boolean }>();
for (const row of KEY_ROWS) {
  for (const k of row) {
    if (k.bijoyBase) BIJOY_CHAR_TO_KEY.set(normalizeText(k.bijoyBase), { code: k.code, shift: false });
    if (k.bijoyShift) BIJOY_CHAR_TO_KEY.set(normalizeText(k.bijoyShift), { code: k.code, shift: true });
  }
}

interface LiveKeyboardDeckProps {
  keyboardMode: KeyboardMode;
  activeKeyCode: string | null;
  targetWord: string;
  currentTyped: string;
}

const LiveKeyboardDeck = memo(function LiveKeyboardDeck({
  keyboardMode,
  activeKeyCode,
  targetWord,
  currentTyped,
}: LiveKeyboardDeckProps) {
  const hint = useMemo(() => {
    if (!targetWord) return null;
    if (keyboardMode === "english") {
      const nextChar = targetWord[currentTyped.length];
      if (!nextChar) return { code: "Space", shift: false };
      if (/^[a-zA-Z]$/.test(nextChar)) {
        return { code: `Key${nextChar.toUpperCase()}`, shift: nextChar !== nextChar.toLowerCase() };
      }
      return null;
    }

    const normTarget = normalizeText(targetWord);
    const normTyped = normalizeText(currentTyped);
    if (normTyped.length >= normTarget.length) {
      return { code: "Space", shift: false };
    }

    if (keyboardMode === "bijoy") {
      const targetG = splitGraphemes(normTarget, "bn");
      const typedG = splitGraphemes(normTyped, "bn");
      const curG = targetG[typedG.length] ?? targetG[0] ?? "";
      // Check first base char or pre-base kar in the next grapheme
      for (const ch of curG) {
        const mapped = BIJOY_CHAR_TO_KEY.get(ch);
        if (mapped) return mapped;
      }
    }
    return null;
  }, [keyboardMode, targetWord, currentTyped]);

  return (
    <div className="isolated-widget tray-recessed">
      <div className="border-gradient-1px rounded-[11px] bg-surface/90 p-3 flex flex-col gap-1.5 select-none">
        {KEY_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1.5">
            {row.map((k) => {
              const isPressed = activeKeyCode === k.code;
              const isHint =
                hint?.code === k.code || (hint?.shift && k.code === "ShiftLeft");
              const isWide = k.code === "ShiftLeft" || k.code === "Backspace";

              return (
                <div
                  key={k.code}
                  className={`relative flex flex-col justify-between rounded-lg border px-2 py-1.5 transition-transform duration-75 ${
                    isWide ? "min-w-14 sm:min-w-16" : "min-w-8 sm:min-w-11"
                  } h-11 sm:h-12 ${
                    isPressed
                      ? "translate-y-[2px] border-accent bg-accent/20 text-text shadow-none"
                      : isHint
                        ? "border-accent/60 bg-accent/10 text-text shadow-[0_2px_0_0_rgba(217,119,87,0.35)]"
                        : "border-border bg-surface-2/80 text-text-dim shadow-[0_2px_0_0_rgba(0,0,0,0.45)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] text-text-faint leading-none">
                      {k.label}
                    </span>
                    {keyboardMode === "bijoy" && k.bijoyShift && (
                      <span
                        className="text-[11px] text-accent leading-none"
                        style={{ fontFamily: "var(--font-bangla)" }}
                      >
                        {k.bijoyShift}
                      </span>
                    )}
                  </div>
                  {keyboardMode === "bijoy" && k.bijoyBase && (
                    <span
                      className="text-sm font-medium text-text leading-none self-center"
                      style={{ fontFamily: "var(--font-bangla)" }}
                    >
                      {k.bijoyBase}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Spacebar */}
        <div className="flex justify-center pt-0.5">
          <div
            className={`w-56 sm:w-72 h-8 rounded-lg border flex items-center justify-center font-mono text-[10px] uppercase tracking-widest transition-transform duration-75 ${
              activeKeyCode === "Space"
                ? "translate-y-[2px] border-accent bg-accent/20 text-text"
                : hint?.code === "Space"
                  ? "border-accent/60 bg-accent/10 text-accent shadow-[0_2px_0_0_rgba(217,119,87,0.35)]"
                  : "border-border bg-surface-2/80 text-text-faint shadow-[0_2px_0_0_rgba(0,0,0,0.45)]"
            }`}
          >
            Space
          </div>
        </div>
      </div>
    </div>
  );
});

export default LiveKeyboardDeck;
