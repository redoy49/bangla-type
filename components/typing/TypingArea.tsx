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

const VISIBLE_LINES = 3;

export default function TypingArea({
  wordGraphemes,
  typedWords,
  currentWordIndex,
  currentTyped,
  locale,
  disabled,
  onKeyDown,
}: TypingAreaProps) {
  const chromeRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null); // the translating word-flow div; caret coords are relative to this
  const markerRef = useRef<HTMLSpanElement>(null);
  const [caret, setCaret] = useState({ x: 0, y: 0, height: 0, visible: false });
  const [lineHeight, setLineHeight] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  // Line height depends on font metrics (Bangla vs. mono font, font size),
  // so re-measure whenever the active locale/font changes rather than
  // hardcoding a value.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measured = parseFloat(getComputedStyle(track).lineHeight);
    if (!Number.isNaN(measured)) setLineHeight(measured);
  }, [locale]);

  // Re-measure the caret's target position every time the rendered text
  // changes (new keystroke, word commit, or word wrap), then derive which
  // line should be scrolled into view. Runs in a layout effect so both the
  // caret and the text-scroll reposition before paint — the CSS transition
  // on each is what produces the smooth glide (both a Monkeytype-style
  // caret slide and a smooth one-line scroll-up as you cross a line break),
  // rather than an abrupt jump or hard clip.
  useLayoutEffect(() => {
    const track = trackRef.current;
    const marker = markerRef.current;
    if (!track || !marker) {
      setCaret((prev) => ({ ...prev, visible: false }));
      return;
    }
    const trackRect = track.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    // trackRect already reflects the current scroll transform, so this
    // offset is scroll-position-independent — both rects shift together.
    const relY = markerRect.top - trackRect.top - track.clientTop;
    setCaret({
      x: markerRect.left - trackRect.left - track.clientLeft,
      y: relY,
      height: markerRect.height,
      visible: true,
    });

    if (lineHeight > 0) {
      const lineIndex = Math.round(relY / lineHeight);
      // Keep one line of look-behind context visible above the current
      // line once scrolling starts (matches the "always see where you
      // came from" feel of a 3-line typing window).
      const linesToScroll = Math.max(0, lineIndex - (VISIBLE_LINES - 2));
      setScrollY(linesToScroll * lineHeight);
    }
  }, [wordGraphemes, typedWords, currentWordIndex, currentTyped, locale, lineHeight]);

  return (
    <div
      ref={chromeRef}
      role="textbox"
      aria-label="Typing test area"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPaste={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
      className={`select-none outline-none rounded-xl border border-border bg-surface/60 p-6 text-2xl leading-relaxed tracking-wide font-medium focus:border-accent/50 transition-colors ${
        disabled ? "opacity-60" : ""
      }`}
      style={{ fontFamily: locale === "bn" ? "var(--font-bangla)" : "var(--font-mono)" }}
    >
      {/* Fixed-height viewport showing exactly VISIBLE_LINES lines; the
          track inside scrolls via transform, never via native overflow
          scrolling, so it can be eased with a CSS transition. */}
      <div className="relative overflow-hidden" style={{ height: lineHeight > 0 ? lineHeight * VISIBLE_LINES : "4.9em" }}>
        <div
          ref={trackRef}
          className="relative flex flex-wrap content-start"
          style={{
            transform: `translateY(${-scrollY}px)`,
            transition: "transform 150ms cubic-bezier(0.65, 0, 0.35, 1)",
          }}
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
      </div>
    </div>
  );
}
