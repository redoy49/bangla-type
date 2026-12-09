"use client";

import { memo, useMemo } from "react";
import { LuDelete } from "react-icons/lu";
import {
  resolveAvroDeckHint,
  resolveBijoyDeckHint,
  type DeckHintState,
  type KeyHintStep,
} from "@/lib/engines/banglaKeySequence";
import type { BijoyKeyEvent } from "@/lib/engines/bijoyEngine";
import type { InputPipelineSource, KeyboardMode } from "@/lib/types";

interface KeyDef {
  code: string;
  label: string;
  bijoyBase?: string;
  bijoyShift?: string;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { code: "Digit1", label: "1", bijoyBase: "১" },
    { code: "Digit2", label: "2", bijoyBase: "২" },
    { code: "Digit3", label: "3", bijoyBase: "৩" },
    { code: "Digit4", label: "4", bijoyBase: "৪", bijoyShift: "৳" },
    { code: "Digit5", label: "5", bijoyBase: "৫" },
    { code: "Digit6", label: "6", bijoyBase: "৬" },
    { code: "Digit7", label: "7", bijoyBase: "৭", bijoyShift: "ঁ" },
    { code: "Digit8", label: "8", bijoyBase: "৮" },
    { code: "Digit9", label: "9", bijoyBase: "৯" },
    { code: "Digit0", label: "0", bijoyBase: "০" },
    { code: "Minus", label: "-" },
    { code: "Backspace", label: "⌫" },
  ],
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
    { code: "BracketLeft", label: "[" },
    { code: "BracketRight", label: "]" },
    { code: "Backslash", label: "\\", bijoyBase: "ৎ", bijoyShift: "ঃ" },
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
    { code: "Semicolon", label: ";", bijoyShift: ":" },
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
    { code: "Comma", label: "," },
    { code: "Period", label: "." },
    { code: "Slash", label: "/", bijoyShift: "?" },
    { code: "ShiftRight", label: "Shift" },
  ],
];

function resolveEnglishHint(targetWord: string, currentTyped: string): DeckHintState {
  if (!targetWord) {
    return { next: null, clusterLabel: "", clusterSteps: [], activeStepIndex: 0, isTypo: false };
  }
  if (!targetWord.startsWith(currentTyped)) {
    return {
      next: { code: "Backspace", shift: false, keyLabel: "⌫", display: "Backspace" },
      clusterLabel: targetWord,
      clusterSteps: [],
      activeStepIndex: 0,
      isTypo: true,
    };
  }
  const ch = targetWord[currentTyped.length];
  if (!ch) {
    const space: KeyHintStep = { code: "Space", shift: false, keyLabel: "Space", display: "Space" };
    return { next: space, clusterLabel: "Space", clusterSteps: [space], activeStepIndex: 0, isTypo: false };
  }
  const code = /^[a-zA-Z]$/.test(ch)
    ? `Key${ch.toUpperCase()}`
    : /^[0-9]$/.test(ch)
      ? `Digit${ch}`
      : ch === "."
        ? "Period"
        : ch === ","
          ? "Comma"
          : ch === "-"
            ? "Minus"
            : "";
  const isUpper = /^[A-Z]$/.test(ch);
  const nextStep: KeyHintStep | null = code
    ? { code, shift: isUpper, keyLabel: isUpper ? `Shift+${ch}` : ch.toUpperCase(), display: ch }
    : null;
  return {
    next: nextStep,
    clusterLabel: ch,
    clusterSteps: nextStep ? [nextStep] : [],
    activeStepIndex: 0,
    isTypo: false,
  };
}

interface LiveKeyboardDeckProps {
  keyboardMode: KeyboardMode;
  activeKeyCode: string | null;
  targetWord: string;
  currentTyped: string;
  romanBuffer?: string;
  bijoyEvents?: BijoyKeyEvent[];
  detectedPipeline?: InputPipelineSource;
}

const LiveKeyboardDeck = memo(function LiveKeyboardDeck({
  keyboardMode,
  activeKeyCode,
  targetWord,
  currentTyped,
  romanBuffer = "",
  bijoyEvents,
  detectedPipeline,
}: LiveKeyboardDeckProps) {
  const hintState = useMemo(() => {
    if (keyboardMode === "english") {
      return resolveEnglishHint(targetWord, currentTyped);
    }
    if (keyboardMode === "avro") {
      return resolveAvroDeckHint({ targetWord, romanBuffer, currentTyped });
    }
    return resolveBijoyDeckHint({ targetWord, currentTyped, bijoyEvents, detectedPipeline });
  }, [keyboardMode, targetWord, currentTyped, romanBuffer, bijoyEvents, detectedPipeline]);

  const hint = hintState.next;

  return (
    <div className="isolated-widget rounded-xl border border-border bg-surface p-3 flex flex-col gap-1.5 select-none">
      {/* Active Cluster Keystroke Step Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1.5 border-b border-border text-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-xs uppercase tracking-wider text-text-faint">
            Next Key
          </span>
          {hintState.clusterLabel && (
            <span
              className="px-2.5 py-0.5 rounded-full bg-surface-2 border border-border text-base text-text leading-tight"
              style={{
                fontFamily: keyboardMode === "english" ? "var(--font-mono)" : "var(--font-bangla)",
              }}
            >
              {hintState.clusterLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hintState.isTypo ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-danger bg-surface-2 text-danger font-mono text-xs">
              <LuDelete size={13} />
              Backspace to fix
            </span>
          ) : (
            hintState.clusterSteps.map((s, idx) => {
              const isDone = idx < hintState.activeStepIndex;
              const isActive = idx === hintState.activeStepIndex;
              return (
                <span key={`${s.code}-${idx}`} className="inline-flex items-center gap-1">
                  {idx > 0 && <span className="text-text-faint text-xs">→</span>}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-mono text-xs transition-colors ${
                        isActive
                          ? "border-accent bg-surface-2 text-accent font-semibold"
                          : isDone
                            ? "border-border bg-bg text-text-faint opacity-50"
                            : "border-border bg-surface-2 text-text-dim"
                      }`}
                    >
                      <span>{s.keyLabel}</span>
                      {keyboardMode !== "english" && s.display !== "Space" && (
                        <span
                          className="text-xs font-medium"
                          style={{
                            fontFamily:
                              keyboardMode === "bijoy" ? "var(--font-bangla)" : "var(--font-mono)",
                          }}
                        >
                          {s.display}
                        </span>
                      )}
                    </span>
                  </span>
                );
              })
            )}
          </div>
        </div>

        {/* Keyboard Rows + Spacebar (horizontally scrollable on narrow mobile screens) */}
        <div className="overflow-x-auto pb-1">
          <div className="w-max mx-auto sm:w-full flex flex-col gap-1.5">
            {KEY_ROWS.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1 sm:gap-1.5">
            {row.map((k) => {
              const isPressed = activeKeyCode === k.code;
              const isShiftMatch =
                hint?.shift && (k.code === "ShiftLeft" || k.code === "ShiftRight");
              const isHint = hint?.code === k.code || isShiftMatch;
              const isWide =
                k.code === "ShiftLeft" || k.code === "ShiftRight" || k.code === "Backspace";

              return (
                <div
                  key={k.code}
                  className={`relative flex flex-col justify-between rounded-lg border px-2 sm:px-2.5 py-1.5 transition-transform duration-75 motion-reduce:transition-none ${
                    isWide ? "min-w-14 sm:min-w-18" : "min-w-7 sm:min-w-10"
                  } h-11 sm:h-12 ${
                    isPressed
                      ? "translate-y-[2px] border-accent bg-accent text-accent-contrast"
                      : isHint && hintState.isTypo
                        ? "border-danger bg-surface-2 text-danger"
                        : isHint
                          ? "border-accent bg-surface-2 text-text"
                          : "border-border bg-bg text-text-dim"
                  }`}
                >
                  <div className="flex items-center justify-between gap-0.5">
                    <span className={`font-mono text-[10px] sm:text-xs leading-none ${isPressed ? "text-accent-contrast" : "text-text-faint"}`}>
                      {k.label}
                    </span>
                    {keyboardMode === "bijoy" && k.bijoyShift && (
                      <span
                        className={`text-xs sm:text-sm leading-none ${isPressed ? "text-accent-contrast" : "text-accent"}`}
                        style={{ fontFamily: "var(--font-bangla)" }}
                      >
                        {k.bijoyShift}
                      </span>
                    )}
                  </div>
                  {keyboardMode === "bijoy" && k.bijoyBase && (
                    <span
                      className={`text-sm sm:text-base font-medium leading-none self-center ${isPressed ? "text-accent-contrast" : "text-text"}`}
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
            className={`w-60 sm:w-80 h-9 rounded-lg border flex items-center justify-center font-mono text-xs uppercase tracking-widest transition-transform duration-75 motion-reduce:transition-none ${
              activeKeyCode === "Space"
                ? "translate-y-[2px] border-accent bg-accent text-accent-contrast"
                : hint?.code === "Space"
                  ? "border-accent bg-surface-2 text-accent"
                  : "border-border bg-bg text-text-faint"
            }`}
          >
            Space
          </div>
        </div>
          </div>
        </div>
    </div>
  );
});

export default LiveKeyboardDeck;
