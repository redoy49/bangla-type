import { describe, it, expect } from "vitest";
import { CARET_PRESETS, shouldSnapLineWrap, stepCaretSpring } from "../lib/caretPhysics";

describe("Smooth Caret kinematics", () => {
  it("exposes all 5 presets in expected order", () => {
    expect(CARET_PRESETS.map((p) => p.value)).toEqual([
      "off",
      "fast",
      "medium",
      "slow",
      "spring",
    ]);
  });

  it("snaps only when vertical delta crosses line-wrap threshold", () => {
    expect(shouldSnapLineWrap(24, 25)).toBe(false);
    expect(shouldSnapLineWrap(24, 28)).toBe(false);
    expect(shouldSnapLineWrap(24, 62)).toBe(true);
    expect(shouldSnapLineWrap(62, 24)).toBe(true);
  });

  it("converges spring state smoothly to target X and underline width", () => {
    let state = { x: 0, vx: 0, width: 2, vw: 0 };
    let settled = false;

    for (let i = 0; i < 60; i++) {
      const res = stepCaretSpring(state, 120, 22, 1 / 60);
      state = res.next;
      settled = res.settled;
      if (settled) break;
    }

    expect(settled).toBe(true);
    expect(state.x).toBe(120);
    expect(state.width).toBe(22);
  });

  it("carries horizontal momentum forward on interrupted keystrokes", () => {
    const step1 = stepCaretSpring({ x: 0, vx: 0, width: 12, vw: 0 }, 20, 14, 1 / 60);
    expect(step1.next.vx).toBeGreaterThan(0);

    // Mid-flight next keypress advances target before stopping
    const step2 = stepCaretSpring(step1.next, 42, 16, 1 / 60);
    expect(step2.next.x).toBeGreaterThan(step1.next.x);
    expect(step2.next.vx).toBeGreaterThan(step1.next.vx);
  });
});
