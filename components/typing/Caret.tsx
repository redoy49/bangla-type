"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { shouldSnapLineWrap, stepCaretSpring, type CaretSpringState } from "@/lib/caretPhysics";
import type { CaretSpeed, CaretStyle } from "@/lib/types";

/**
 * Zero-width inline anchor placed inside the character flow so TypingArea can
 * measure exact screen coordinates and character widths for the caret overlay.
 */
export const CaretMarker = forwardRef<HTMLSpanElement>(function CaretMarker(_, ref) {
  return (
    <span
      ref={ref}
      aria-hidden
      data-caret-marker="true"
      className="inline-block w-0 h-[1em] align-middle"
    />
  );
});

export interface CaretTarget {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface SmoothCaretHandle {
  moveTo: (target: CaretTarget) => void;
}

interface SmoothCaretOverlayProps {
  speed: CaretSpeed;
  styleMode: CaretStyle;
  variant?: "primary" | "ghost";
}

const SPEED_CLASS: Record<CaretSpeed, string> = {
  off: "caret-glide-off",
  fast: "caret-glide-fast",
  medium: "caret-glide-medium",
  slow: "caret-glide-slow",
  spring: "caret-glide-spring",
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * GPU-composited caret overlay supporting 5 motion presets (Off, Fast, Medium,
 * Slow, 60fps Momentum Spring) and 2 shapes (Line |, Underline _) with zero
 * forced reflows (`offsetWidth`) and clean vertical line-wrap snapping.
 */
export const SmoothCaretOverlay = forwardRef<SmoothCaretHandle, SmoothCaretOverlayProps>(
  function SmoothCaretOverlay({ speed, styleMode, variant = "primary" }, ref) {
    const elRef = useRef<HTMLSpanElement>(null);
    const hasPosRef = useRef(false);
    const lastYRef = useRef(0);
    const snapRafRef = useRef<number | null>(null);
    const springRafRef = useRef<number | null>(null);
    const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const springStateRef = useRef<CaretSpringState>({ x: 0, vx: 0, width: 2, vw: 0 });
    const springGoalRef = useRef({ x: 0, y: 0, width: 2, height: 24 });
    const lastFrameAtRef = useRef(0);

    const [isIdle, setIsIdle] = useState(true);

    const stopSpring = () => {
      if (springRafRef.current !== null) {
        cancelAnimationFrame(springRafRef.current);
        springRafRef.current = null;
      }
    };

    const stopSnapRestore = () => {
      if (snapRafRef.current !== null) {
        cancelAnimationFrame(snapRafRef.current);
        snapRafRef.current = null;
      }
    };

    useEffect(() => {
      return () => {
        stopSpring();
        stopSnapRestore();
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        moveTo(target: CaretTarget) {
          const el = elRef.current;
          if (!el) return;

          if (!target.visible) {
            el.style.opacity = "0";
            hasPosRef.current = false;
            stopSpring();
            return;
          }

          const visualH = styleMode === "underline" ? 2.5 : Math.max(16, target.height);
          const visualW = styleMode === "underline" ? Math.max(10, target.width) : 2;
          const visualX = target.x;
          const visualY =
            styleMode === "underline" ? target.y + Math.max(0, target.height - 3) : target.y;

          const reduceMotion = prefersReducedMotion();
          const lineWrapped = shouldSnapLineWrap(lastYRef.current, visualY);
          const shouldSnap =
            !hasPosRef.current || lineWrapped || reduceMotion || speed === "off";

          lastYRef.current = visualY;

          if (variant === "primary" && hasPosRef.current) {
            setIsIdle(false);
            if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
            idleTimerRef.current = setTimeout(() => setIsIdle(true), 450);
          }

          hasPosRef.current = true;

          if (shouldSnap) {
            stopSpring();
            stopSnapRestore();
            springStateRef.current = { x: visualX, vx: 0, width: visualW, vw: 0 };
            springGoalRef.current = { x: visualX, y: visualY, width: visualW, height: visualH };

            el.style.transition = "none";
            el.style.transform = `translate3d(${visualX}px, ${visualY}px, 0)`;
            el.style.width = `${visualW}px`;
            el.style.height = `${visualH}px`;
            el.style.opacity = "1";

            // Restore CSS glide on a subsequent frame cleanly without synchronous offsetWidth reflow
            snapRafRef.current = requestAnimationFrame(() => {
              snapRafRef.current = requestAnimationFrame(() => {
                if (elRef.current) elRef.current.style.transition = "";
                snapRafRef.current = null;
              });
            });
            return;
          }

          if (speed === "spring") {
            springGoalRef.current = { x: visualX, y: visualY, width: visualW, height: visualH };
            el.style.height = `${visualH}px`;
            el.style.opacity = "1";

            if (springRafRef.current === null) {
              lastFrameAtRef.current = performance.now();
              const tick = (now: number) => {
                const node = elRef.current;
                if (!node) {
                  springRafRef.current = null;
                  return;
                }
                const dt = (now - lastFrameAtRef.current) / 1000;
                lastFrameAtRef.current = now;

                const goal = springGoalRef.current;
                const { next, settled } = stepCaretSpring(
                  springStateRef.current,
                  goal.x,
                  goal.width,
                  dt
                );
                springStateRef.current = next;

                node.style.transform = `translate3d(${next.x.toFixed(2)}px, ${goal.y.toFixed(2)}px, 0)`;
                node.style.width = `${next.width.toFixed(2)}px`;

                if (settled) {
                  springRafRef.current = null;
                } else {
                  springRafRef.current = requestAnimationFrame(tick);
                }
              };
              springRafRef.current = requestAnimationFrame(tick);
            }
            return;
          }

          stopSpring();
          springStateRef.current = { x: visualX, vx: 0, width: visualW, vw: 0 };
          springGoalRef.current = { x: visualX, y: visualY, width: visualW, height: visualH };
          el.style.transform = `translate3d(${visualX}px, ${visualY}px, 0)`;
          el.style.width = `${visualW}px`;
          el.style.height = `${visualH}px`;
          el.style.opacity = "1";
        },
      }),
      [speed, styleMode, variant]
    );

    const toneClass =
      variant === "primary"
        ? `bg-accent shadow-[0_0_8px_rgba(217,119,87,0.45)] ${isIdle ? "caret-idle-blink" : ""}`
        : "bg-text-dim/45";

    return (
      <span
        ref={elRef}
        aria-hidden
        className={`pointer-events-none absolute top-0 left-0 rounded-full will-change-transform ${SPEED_CLASS[speed]} ${toneClass}`}
        style={{ opacity: 0, width: 2, height: 24 }}
      />
    );
  }
);
