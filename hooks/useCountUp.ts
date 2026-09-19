"use client";

import { useEffect, useState } from "react";

interface CountUpOptions {
  durationMs?: number;
  decimals?: number;
  /** Delay before this value starts animating — lets a group of stats stagger in. */
  delayMs?: number;
}

/**
 * Animates a number from 0 up to `target` with an ease-out curve, used for
 * the results-screen stat reveal. Runs once per `target` change (a new
 * result), not continuously — cheap, self-contained rAF loop.
 */
export function useCountUp(target: number, options: CountUpOptions = {}): number {
  const { durationMs = 700, decimals = 0, delayMs = 0 } = options;
  const [value, setValue] = useState(0);

  useEffect(() => {
    let rafId: number;

    function animate() {
      const start = performance.now();
      function tick(now: number) {
        const elapsed = now - start;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
        setValue(Number((target * eased).toFixed(decimals)));
        if (t < 1) rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }

    // Each ResultScreen mount gets a fresh useCountUp instance (the
    // component unmounts between tests), so state already starts at its
    // useState(0) default — no explicit reset needed here.
    const timeoutId = setTimeout(animate, delayMs);
    return () => {
      clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
    };
  }, [target, durationMs, decimals, delayMs]);

  return value;
}
