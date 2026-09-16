"use client";

import { forwardRef, useLayoutEffect, useRef } from "react";

/**
 * Zero-width anchor rendered inline at the exact caret position within the
 * character flow. It has no visible size — it exists purely so the parent
 * can measure `getBoundingClientRect()` on it and place the real (visible)
 * caret with an absolutely-positioned overlay. This is what lets the caret
 * slide smoothly between positions instead of "popping" as part of normal
 * text reflow.
 */
export const CaretMarker = forwardRef<HTMLSpanElement>(function CaretMarker(_, ref) {
  return <span ref={ref} aria-hidden className="inline-block w-0 h-[1em] align-middle" />;
});

interface CaretOverlayProps {
  x: number;
  y: number;
  height: number;
  visible: boolean;
}

/**
 * The actual visible caret. Positioned via `transform: translate(...)` with
 * a short CSS transition, so moving from character to character (or
 * wrapping to a new line) glides instead of jumping — the Monkeytype feel.
 *
 * Blink is restarted (not just left running) on every position change by
 * toggling the animation off and back on via direct style mutation. That
 * keeps the caret reading as "solid" while actively typing (it moves faster
 * than the blink cycle) and only visibly blinking once typing pauses,
 * without remounting the element — a remount would also reset `transform`
 * and kill the slide transition on the very keystroke we're trying to
 * animate.
 */
export function CaretOverlay({ x, y, height, visible }: CaretOverlayProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.animation = "none";
    void el.offsetWidth; // force reflow so re-enabling the animation restarts it
    el.style.animation = "";
  }, [x, y]);

  return (
    <span
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 w-0.5 rounded-full bg-accent animate-caret-blink will-change-transform"
      style={{
        height,
        opacity: visible ? 1 : 0,
        transform: `translate(${x}px, ${y}px)`,
        transition: "transform 100ms cubic-bezier(0.65, 0, 0.35, 1), opacity 100ms ease-out",
      }}
    />
  );
}
