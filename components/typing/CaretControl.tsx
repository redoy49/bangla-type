"use client";

import { useEffect, useId } from "react";
import { LuTextCursorInput } from "react-icons/lu";
import type { CaretStyle } from "@/lib/types";

interface CaretControlProps {
  styleMode: CaretStyle;
  onStyleChange: (style: CaretStyle) => void;
}

const STYLES: { value: CaretStyle; label: string; glyph: string }[] = [
  { value: "line", label: "Line", glyph: "|" },
  { value: "underline", label: "Underline", glyph: "_" },
];

export default function CaretControl({ styleMode, onStyleChange }: CaretControlProps) {
  const popoverId = useId();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      void import("@oddbird/popover-polyfill");
    }
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      void import("invokers-polyfill");
    }
  }, []);

  const currentStyle = STYLES.find((s) => s.value === styleMode) ?? STYLES[0];

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        {...({ commandfor: popoverId, command: "toggle-popover" } as Record<string, string>)}
        title="Choose caret shape (Line / Underline)"
        className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-border bg-surface text-text-dim hover:text-accent hover:border-accent transition-colors cursor-pointer"
      >
        <LuTextCursorInput size={13} className="text-accent" />
        <span>Caret: {currentStyle.label}</span>
      </button>

      <div
        id={popoverId}
        {...({ popover: "auto" } as Record<string, string>)}
        className="mwg-anchored-popover isolated-widget z-50 w-56 rounded-xl border border-border bg-surface p-3.5 text-xs text-text"
      >
        <div className="flex flex-col gap-2">
          <span className="font-mono uppercase tracking-wider text-text-faint text-[11px]">
            Caret Shape
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {STYLES.map((opt) => {
              const active = opt.value === styleMode;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onStyleChange(opt.value)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md font-mono text-xs border transition-colors cursor-pointer ${
                    active
                      ? "border-accent bg-accent text-accent-contrast font-semibold"
                      : "border-border bg-bg text-text-dim hover:text-text"
                  }`}
                >
                  <span className={`font-bold ${active ? "text-accent-contrast" : "text-accent"}`}>{opt.glyph}</span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
