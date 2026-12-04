import type { CaretSpeed } from "@/lib/types";

export interface CaretPresetMeta {
  value: CaretSpeed;
  label: string;
  durationMs: number;
  hint: string;
}

export const CARET_PRESETS: CaretPresetMeta[] = [
  { value: "off", label: "Off", durationMs: 0, hint: "0ms instant snap" },
  { value: "fast", label: "Fast", durationMs: 45, hint: "45ms crisp glide" },
  { value: "medium", label: "Medium", durationMs: 78, hint: "78ms Monkeytype fluid" },
  { value: "slow", label: "Slow", durationMs: 125, hint: "125ms slow liquid" },
  { value: "spring", label: "Spring", durationMs: 150, hint: "60fps momentum spring" },
];

export interface CaretSpringState {
  x: number;
  vx: number;
  width: number;
  vw: number;
}

const SPRING_STIFFNESS = 680;
const SPRING_DAMPING = 42;
const SETTLE_POS_EPS = 0.08;
const SETTLE_VEL_EPS = 0.4;

export function shouldSnapLineWrap(prevY: number, nextY: number, thresholdPx = 6): boolean {
  return Math.abs(nextY - prevY) > thresholdPx;
}

/**
 * Advances a continuous-momentum 1D spring for caret X and width so fast
 * consecutive keystrokes carry velocity instead of restarting ease curves.
 */
export function stepCaretSpring(
  state: CaretSpringState,
  targetX: number,
  targetWidth: number,
  dtSec: number
): { next: CaretSpringState; settled: boolean } {
  const dt = Math.min(Math.max(dtSec, 0.001), 0.05);

  const ax = (targetX - state.x) * SPRING_STIFFNESS - state.vx * SPRING_DAMPING;
  const vx = state.vx + ax * dt;
  const x = state.x + vx * dt;

  const aw = (targetWidth - state.width) * SPRING_STIFFNESS - state.vw * SPRING_DAMPING;
  const vw = state.vw + aw * dt;
  const width = Math.max(2, state.width + vw * dt);

  const settled =
    Math.abs(targetX - x) < SETTLE_POS_EPS &&
    Math.abs(vx) < SETTLE_VEL_EPS &&
    Math.abs(targetWidth - width) < SETTLE_POS_EPS &&
    Math.abs(vw) < SETTLE_VEL_EPS;

  if (settled) {
    return {
      next: { x: targetX, vx: 0, width: targetWidth, vw: 0 },
      settled: true,
    };
  }

  return {
    next: { x, vx, width, vw },
    settled: false,
  };
}
