"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CaretMarker,
  SmoothCaretOverlay,
  type SmoothCaretHandle,
} from "@/components/typing/Caret";
import { compareGraphemes, splitGraphemes, type CharState } from "@/lib/engines/graphemeEngine";
import type { CaretStyle, TextSize } from "@/lib/types";

const STATE_CLASS: Record<CharState, string> = {
  pending: "text-text-faint",
  partial: "text-text-dim underline decoration-accent/50",
  correct: "text-text",
  incorrect: "text-danger underline decoration-danger/70",
  extra: "text-danger/80",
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
      <span className="inline-block mr-[0.25ch]">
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
  const compared = compareGraphemes(chars, typedGraphemes, isCurrent && locale === "bn");
  const caretIndex = isCurrent ? typedGraphemes.length : -1;

  return (
    <span className="inline-block mr-[0.25ch]">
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

  // Return focus to the typing input after pointer-clicking toolbar/control buttons,
  // and capture printable keystrokes anywhere on the page unless an input/dialog is active.
  useEffect(() => {
    if (disabled) return;

    function isEditableOrModal(el: Element | null): boolean {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if ((el as HTMLElement).isContentEditable) return true;
      if (el.closest("dialog[open], [popover]:popover-open")) return true;
      return false;
    }

    function onDocumentClick(e: MouseEvent) {
      // Only refocus after pointer clicks (e.detail > 0), preserving keyboard Tab navigation
      if (e.detail === 0) return;
      const target = e.target as Element | null;
      const btn = target?.closest("button");
      if (!btn) return;
      if (btn.hasAttribute("commandfor") || btn.closest("dialog, [popover], [data-no-refocus]")) {
        return;
      }
      btn.blur();
      requestAnimationFrame(() => {
        if (!isEditableOrModal(document.activeElement)) {
          inputRef.current?.focus({ preventScroll: true });
        }
      });
    }

    function onWindowKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const input = inputRef.current;
      if (!input || document.activeElement === input) return;
      if (isEditableOrModal(document.activeElement)) return;
      if (e.key.length !== 1) return;
      if (document.activeElement?.tagName === "BUTTON" && e.key === " ") return;

      input.focus({ preventScroll: true });
    }

    document.addEventListener("click", onDocumentClick);
    window.addEventListener("keydown", onWindowKeyDown, { capture: true });
    return () => {
      document.removeEventListener("click", onDocumentClick);
      window.removeEventListener("keydown", onWindowKeyDown, { capture: true });
    };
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
  }, [locale, textSize]);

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
    textSize,
    lineHeight,
    disabled,
    caretStyle,
    inputRef,
  ]);

  return (
    <div
      onClick={() => inputRef.current?.focus({ preventScroll: true })}
      className={`typing-stage relative select-none cursor-text py-2 text-[35px] ${
        locale === "bn"
          ? "font-bangla font-medium tracking-normal leading-[1.85]"
          : "font-commissioner font-[440] tracking-normal leading-relaxed"
      } ${disabled ? "opacity-60" : ""}`}
    >
      <div
        className="relative overflow-hidden"
        style={{ height: lineHeight > 0 ? lineHeight * VISIBLE_LINES : "5.4em" }}
      >
        <div
          ref={trackRef}
          className="relative text-justify"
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
              className="pointer-events-none absolute top-0 left-0 text-accent text-sm font-semibold px-1 rounded bg-surface-2 border border-accent"
            >
              ◌{pendingHint}
            </span>
          )}

          {wordGraphemes.map((chars, i) => (
            <span key={i}>
              <Word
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
              />{" "}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
