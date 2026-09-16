"use client";

import { memo } from "react";
import Caret from "@/components/typing/Caret";
import { compareGraphemes, splitGraphemes, type CharState } from "@/lib/engines/graphemeEngine";

const STATE_CLASS: Record<CharState, string> = {
  pending: "text-neutral-500",
  correct: "text-neutral-100",
  incorrect: "text-red-400 underline decoration-red-500/70",
  extra: "text-red-500/80",
};

interface WordProps {
  chars: string[];
  typed: string | null; // null = future word, not yet reached
  isCurrent: boolean;
  locale: string;
}

const Word = memo(function Word({ chars, typed, isCurrent, locale }: WordProps) {
  if (typed === null) {
    return (
      <span className="mr-[0.6ch]">
        {chars.map((c, i) => (
          <span key={i} className="text-neutral-500">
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
      {caretIndex === 0 && <Caret />}
      {compared.map((c, i) => (
        <span key={i}>
          <span className={STATE_CLASS[c.state]}>{c.char}</span>
          {caretIndex === i + 1 && <Caret />}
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
  return (
    <div
      role="textbox"
      aria-label="Typing test area"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPaste={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      className={`select-none outline-none rounded-xl border border-neutral-800 bg-neutral-900/40 p-6 text-2xl leading-relaxed tracking-wide font-medium max-h-[9.5em] overflow-hidden focus:border-amber-500/50 transition-colors ${
        disabled ? "opacity-60" : ""
      }`}
      style={{ fontFamily: locale === "bn" ? "var(--font-bangla)" : "var(--font-mono)" }}
    >
      {wordGraphemes.map((chars, i) => (
        <Word
          key={i}
          chars={chars}
          typed={i < currentWordIndex ? typedWords[i] : i === currentWordIndex ? currentTyped : null}
          isCurrent={i === currentWordIndex}
          locale={locale}
        />
      ))}
    </div>
  );
}
