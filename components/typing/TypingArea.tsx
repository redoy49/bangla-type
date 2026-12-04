"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CaretMarker,
  SmoothCaretOverlay,
  type SmoothCaretHandle,
} from "@/components/typing/Caret";
import { compareGraphemes, splitGraphemes, type CharState } from "@/lib/engines/graphemeEngine";
import { resolveTypingFontFamily } from "@/lib/fonts";
import type { BanglaFont, CaretStyle, EnglishFont, TextSize } from "@/lib/types";

const STATE_CLASS: Record<CharState, string> = {
  pending: "text-text-faint",
  correct: "text-text",
  incorrect: "text-danger underline decoration-danger/70",
  extra: "text-danger/80",
};

const SIZE_CLASS: Record<TextSize, string> = {
  md: "text-xl",
  lg: "text-2xl",
  xl: "text-3xl",
};

interface WordProps {
  chars: string[];
  typed: string | null;
  isCurrent: boolean;
  locale: string;
  markerRef: React.RefObject<HTMLSpanElement | null> | null;
  ghostCharIndex: number;
  ghostRef: React.RefObject<HTMLSpanElement | null> | null;
}

const Word = memo(function Word({
  chars,
  typed,
  isCurrent,
  locale,
  markerRef,
  ghostCharIndex,
  ghostRef,
}: WordProps) {
  if (typed === null) {
    return (
      <span className="mr-[0.6ch]">
        {ghostCharIndex === 0 && <CaretMarker ref={ghostRef} />}
        {chars.map((c, i) => (
          <span key={i} data-char="">
            <span className="text-text-faint">{c}</span>
            {ghostCharIndex === i + 1 && <CaretMarker ref={ghostRef} />}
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
      {ghostCharIndex === 0 && <CaretMarker ref={ghostRef} />}
      {compared.map((c, i) => (
        <span key={i} data-char="">
          <span className={`${STATE_CLASS[c.state]} transition-colors duration-150`}>{c.char}</span>
          {caretIndex === i + 1 && <CaretMarker ref={markerRef} />}
          {ghostCharIndex === i + 1 && <CaretMarker ref={ghostRef} />}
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
  running: boolean;
  ghostWpm?: number | null;
  banglaFont?: BanglaFont;
  englishFont?: EnglishFont;
  textSize?: TextSize;
  caretStyle?: CaretStyle;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onKeyUp: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onInput: (e: React.FormEvent<HTMLInputElement>) => void;
  onCompositionStart: () => void;
  onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => void;
}

const VISIBLE_LINES = 3;

function computeGhostPosition(
  running: boolean,
  ghostWpm: number | null | undefined,
  ghostCharTotal: number,
  wordGraphemes: string[][]
): { wordIdx: number; charIdx: number } {
  if (!running || !ghostWpm || ghostWpm <= 0) return { wordIdx: -1, charIdx: -1 };
  let remaining = ghostCharTotal;
  for (let w = 0; w < wordGraphemes.length; w++) {
    const len = wordGraphemes[w].length;
    if (remaining <= len) {
      return { wordIdx: w, charIdx: remaining };
    }
    remaining -= len + 1;
  }
  return { wordIdx: -1, charIdx: -1 };
}

function measureNextCharWidth(marker: HTMLSpanElement, fallbackHeight: number): number {
  const spaceFallback = Math.max(10, Math.round(fallbackHeight * 0.44));
  let nextEl: Element | null = marker.parentElement?.hasAttribute("data-char")
    ? marker.parentElement.nextElementSibling
    : marker.nextElementSibling;

  while (nextEl && nextEl.hasAttribute("data-caret-marker")) {
    nextEl = nextEl.nextElementSibling;
  }

  if (!nextEl) return spaceFallback;
  const w = nextEl.getBoundingClientRect().width;
  return w > 2 ? w : spaceFallback;
}

export default function TypingArea({
  wordGraphemes,
  typedWords,
  currentWordIndex,
  currentTyped,
  pendingHint,
  locale,
  disabled,
  running,
  ghostWpm,
  banglaFont = "solaimani",
  englishFont = "roboto-mono",
  textSize = "lg",
  caretStyle = "line",
  inputRef,
  onKeyDown,
  onKeyUp,
  onInput,
  onCompositionStart,
  onCompositionEnd,
}: TypingAreaProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const primaryCaretRef = useRef<SmoothCaretHandle>(null);
  const ghostCaretRef = useRef<SmoothCaretHandle>(null);

  const [ghostCharTotal, setGhostCharTotal] = useState(0);
  const [lineHeight, setLineHeight] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [disabled, inputRef]);

  // Smooth Ghost Pacer timer: updates state only when the ghost advances by 1 character
  useEffect(() => {
    if (!running || !ghostWpm || ghostWpm <= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGhostCharTotal(0);
      return;
    }
    const startedAt = performance.now();
    const charsPerMs = (ghostWpm * 5) / 60000;
    let rafId = 0;

    const tick = () => {
      const nextCount = Math.floor((performance.now() - startedAt) * charsPerMs);
      setGhostCharTotal((prev) => (prev === nextCount ? prev : nextCount));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, ghostWpm]);

  const ghostPos = computeGhostPosition(running, ghostWpm, ghostCharTotal, wordGraphemes);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measured = parseFloat(getComputedStyle(track).lineHeight);
    if (!Number.isNaN(measured)) setLineHeight(measured);
  }, [locale, banglaFont, englishFont, textSize]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const marker = markerRef.current;
    if (!track || !marker || disabled) {
      primaryCaretRef.current?.moveTo({ x: 0, y: 0, width: 2, height: 24, visible: false });
      ghostCaretRef.current?.moveTo({ x: 0, y: 0, width: 2, height: 24, visible: false });
      return;
    }

    const trackRect = track.getBoundingClientRect();
    const markerRect = marker.getBoundingClientRect();
    const x = markerRect.left - trackRect.left - track.clientLeft;
    const y = markerRect.top - trackRect.top - track.clientTop;
    const charW = measureNextCharWidth(marker, markerRect.height);

    primaryCaretRef.current?.moveTo({
      x,
      y,
      width: charW,
      height: markerRect.height,
      visible: true,
    });

    if (inputRef.current) {
      inputRef.current.style.height = `${markerRect.height || 28}px`;
      inputRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }

    if (hintRef.current) {
      hintRef.current.style.transform = `translate3d(${x + 4}px, ${Math.max(0, y - 16)}px, 0)`;
    }

    if (lineHeight > 0) {
      const lineIndex = Math.round(y / lineHeight);
      const linesToScroll = Math.max(0, lineIndex - (VISIBLE_LINES - 2));
      const nextScroll = linesToScroll * lineHeight;
      setScrollY((prev) => (prev === nextScroll ? prev : nextScroll));
    }

    const gMarker = ghostRef.current;
    if (gMarker) {
      const gRect = gMarker.getBoundingClientRect();
      ghostCaretRef.current?.moveTo({
        x: gRect.left - trackRect.left - track.clientLeft,
        y: gRect.top - trackRect.top - track.clientTop,
        width: measureNextCharWidth(gMarker, gRect.height),
        height: gRect.height,
        visible: true,
      });
    } else {
      ghostCaretRef.current?.moveTo({ x: 0, y: 0, width: 2, height: 24, visible: false });
    }
  }, [
    wordGraphemes,
    typedWords,
    currentWordIndex,
    currentTyped,
    pendingHint,
    ghostPos.wordIdx,
    ghostPos.charIdx,
    locale,
    banglaFont,
    englishFont,
    textSize,
    lineHeight,
    disabled,
    caretStyle,
    inputRef,
  ]);

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[26rem] h-36 rounded-full bg-accent/[0.12] blur-3xl"
      />
      <div className="tray-recessed relative">
        <div
          onClick={() => inputRef.current?.focus({ preventScroll: true })}
          className={`typing-stage border-gradient-1px relative select-none cursor-text rounded-[11px] bg-surface/90 p-6 font-medium focus-within:bg-surface transition-colors ${
            SIZE_CLASS[textSize]
          } ${
            locale === "bn" ? "tracking-normal leading-[1.85]" : "tracking-wide leading-relaxed"
          } ${disabled ? "opacity-60" : ""}`}
          style={{
            fontFamily: resolveTypingFontFamily(
              locale === "bn" ? "bangla" : "english",
              banglaFont,
              englishFont
            ),
          }}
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
              />

              {/* Ghost PB Pacer Caret (shares smooth Spring kinematics + line-wrap snap) */}
              <SmoothCaretOverlay
                ref={ghostCaretRef}
                styleMode={caretStyle}
                variant="ghost"
              />

              {/* Active Typing Caret */}
              <SmoothCaretOverlay
                ref={primaryCaretRef}
                styleMode={caretStyle}
                variant="primary"
              />

              {pendingHint && !disabled && (
                <span
                  ref={hintRef}
                  aria-hidden
                  className="pointer-events-none absolute top-0 left-0 text-accent/90 text-sm font-semibold px-1 rounded bg-accent/15 border border-accent/30"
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
                  ghostCharIndex={ghostPos.wordIdx === i ? ghostPos.charIdx : -1}
                  ghostRef={ghostPos.wordIdx === i ? ghostRef : null}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
