"use client";

import { memo, useLayoutEffect, useRef, useState } from "react";
import { CaretMarker, CaretOverlay } from "@/components/typing/Caret";
import { compareGraphemes, splitGraphemes, type CharState } from "@/lib/engines/graphemeEngine";

const STATE_CLASS: Record<CharState, string> = {
  pending: "text-text-faint",
  correct: "text-text",
  incorrect: "text-danger underline decoration-danger/70",
  extra: "text-danger/80",
};

interface WordProps {
  chars: string[];
  typed: string | null; // null = future word, not yet reached
  isCurrent: boolean;
  locale: string;
  markerRef: React.RefObject<HTMLSpanElement | null> | null;
}

const Word = memo(function Word({ chars, typed, isCurrent, locale, markerRef }: WordProps) {
  if (typed === null) {
    return (
      <span className="mr-[0.6ch]">
        {chars.map((c, i) => (
          <span key={i} className="text-text-faint">
            {c}
          </span>
        ))}
      </span>
    );
  }

  const typedGraphemes = splitGraphemes(typed, locale);
  const compared = compareGraphemes(chars, typedGraphemes);
  const caretIndex = isCurrent ? typedGraphemes.length : -1;

  return (
    <span className="mr-[0.6ch]">
      {caretIndex === 0 && <CaretMarker ref={markerRef} />}
      {compared.map((c, i) => (
        <span key={i}>
          <span className={`${STATE_CLASS[c.state]} transition-colors duration-150`}>{c.char}</span>
          {caretIndex === i + 1 && <CaretMarker ref={markerRef} />}
        </span>
      ))}
    </span>
  );
});

interface TypingAreaProps {
  wordGraphemes: string[][];
  typedWords: string[];
  currentWordIndex: number;
  currentTyped: string;
  locale: string;
  disabled: boolean;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

export default function TypingArea({
  wordGraphemes,
  typedWords,
  currentWordIndex,
  currentTyped,
  locale,
  disabled,
  onKeyDown,
}: TypingAreaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const [caret, setCaret] = useState({ x: 0, y: 0, height: 0, visible: false });

  // Re-measure the caret's target position every time the rendered text
  // changes (new keystroke, word commit, or word wrap). Runs in a layout
  // effect so the overlay repositions before paint, and the CSS transition
  // on the overlay itself is what produces the smooth glide between spots.
  useLayoutEffect(() => {
    const container = containerRef.current;
    const marker = markerRef.current;
    if (!container || !marker) {
      setCaret((prev) => ({ ...prev, visible: false }));
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    setCaret({
      x: markerRect.left - containerRect.left - container.clientLeft,
      y: markerRect.top - containerRect.top - container.clientTop,
      height: markerRect.height,
      visible: true,
    });
  }, [wordGraphemes, typedWords, currentWordIndex, currentTyped, locale]);

  return (
    <div
      ref={containerRef}
      role="textbox"
      aria-label="Typing test area"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPaste={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative select-none outline-none rounded-xl border border-border bg-surface/60 p-6 text-2xl leading-relaxed tracking-wide font-medium max-h-[9.5em] overflow-hidden focus:border-accent/50 transition-colors flex flex-wrap content-start ${
        disabled ? "opacity-60" : ""
      }`}
      style={{ fontFamily: locale === "bn" ? "var(--font-bangla)" : "var(--font-mono)" }}
    >
      <CaretOverlay x={caret.x} y={caret.y} height={caret.height} visible={caret.visible && !disabled} />
      {wordGraphemes.map((chars, i) => (
        <Word
          key={i}
          chars={chars}
          typed={i < currentWordIndex ? typedWords[i] : i === currentWordIndex ? currentTyped : null}
          isCurrent={i === currentWordIndex}
          locale={locale}
          markerRef={i === currentWordIndex ? markerRef : null}
        />
      ))}
    </div>
  );
}
