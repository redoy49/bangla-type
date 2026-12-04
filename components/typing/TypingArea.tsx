"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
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
    <span className={`mr-[0.6ch] ${isCurrent ? "rounded-md bg-text/[0.045] px-1 -mx-1" : ""}`}>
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
  pendingHint: string | null;
  locale: string;
  disabled: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onKeyUp: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onInput: (e: React.FormEvent<HTMLInputElement>) => void;
  onCompositionStart: () => void;
  onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => void;
}

const VISIBLE_LINES = 3;

export default function TypingArea({
  wordGraphemes,
  typedWords,
  currentWordIndex,
  currentTyped,
  pendingHint,
  locale,
  disabled,
  inputRef,
  onKeyDown,
  onKeyUp,
  onInput,
  onCompositionStart,
  onCompositionEnd,
}: TypingAreaProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const [caret, setCaret] = useState({ x: 0, y: 0, height: 0, visible: false });
  const [lineHeight, setLineHeight] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  // Auto-focus hidden input on mount so user can start typing immediately
  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [disabled, inputRef]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measured = parseFloat(getComputedStyle(track).lineHeight);
    if (!Number.isNaN(measured)) setLineHeight(measured);
  }, [locale]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const marker = markerRef.current;
    if (!track || !marker) {
      setCaret((prev) => ({ ...prev, visible: false }));
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    const relY = markerRect.top - trackRect.top - track.clientTop;
    setCaret({
      x: markerRect.left - trackRect.left - track.clientLeft,
      y: relY,
      height: markerRect.height,
      visible: true,
    });

    if (lineHeight > 0) {
      const lineIndex = Math.round(relY / lineHeight);
      const linesToScroll = Math.max(0, lineIndex - (VISIBLE_LINES - 2));
      setScrollY(linesToScroll * lineHeight);
    }
  }, [wordGraphemes, typedWords, currentWordIndex, currentTyped, locale, lineHeight]);

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[26rem] h-36 rounded-full bg-accent/[0.12] blur-3xl"
      />
      <div className="tray-recessed relative">
        <div
          onClick={() => inputRef.current?.focus({ preventScroll: true })}
          className={`border-gradient-1px relative select-none cursor-text rounded-[11px] bg-surface/90 p-6 text-2xl font-medium focus-within:bg-surface transition-colors ${
            locale === "bn" ? "tracking-normal leading-[1.85]" : "tracking-wide leading-relaxed"
          } ${disabled ? "opacity-60" : ""}`}
          style={{ fontFamily: locale === "bn" ? "var(--font-bangla)" : "var(--font-mono)" }}
        >
      <div
        className="relative overflow-hidden"
        style={{ height: lineHeight > 0 ? lineHeight * VISIBLE_LINES : "5.4em" }}
      >
        <div
          ref={trackRef}
          className="relative flex flex-wrap content-start"
          style={{
            transform: `translateY(${-scrollY}px)`,
            transition: "transform 150ms cubic-bezier(0.65, 0, 0.35, 1)",
          }}
        >
          {/* Real <input> positioned at the caret so OS IME candidate windows
              and mobile virtual keyboards work natively. */}
          <input
            ref={inputRef}
            type="text"
            aria-label="Typing test input"
            disabled={disabled}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onInput={onInput}
            onCompositionStart={onCompositionStart}
            onCompositionEnd={onCompositionEnd}
            onPaste={(e) => e.preventDefault()}
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            className="pointer-events-none absolute top-0 left-0 w-4 opacity-0 outline-none border-0 bg-transparent p-0 m-0"
            style={{
              height: caret.height || 28,
              transform: `translate(${caret.x}px, ${caret.y}px)`,
            }}
          />

          <CaretOverlay
            x={caret.x}
            y={caret.y}
            height={caret.height}
            visible={caret.visible && !disabled}
          />

          {pendingHint && caret.visible && !disabled && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 text-accent/80 text-sm font-semibold px-1 rounded bg-accent/10 border border-accent/25"
              style={{
                transform: `translate(${caret.x + 4}px, ${Math.max(0, caret.y - 16)}px)`,
              }}
            >
              ◌{pendingHint}
            </span>
          )}

          {wordGraphemes.map((chars, i) => (
            <Word
              key={i}
              chars={chars}
              typed={
                i < currentWordIndex
                  ? typedWords[i]
                  : i === currentWordIndex
                    ? currentTyped
                    : null
              }
              isCurrent={i === currentWordIndex}
              locale={locale}
              markerRef={i === currentWordIndex ? markerRef : null}
            />
          ))}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
}
