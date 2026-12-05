import {
  computeDestroyPoints,
  doesKeyMatchStep,
  getStageDef,
  type ArcadeKeyInput,
  type ArcadeMode,
  type ArcadeTargetSpec,
  type ArenaSkin,
  type StageId,
} from "@/lib/arcade/curriculum";
import type { BijoyKeyEvent } from "@/lib/engines/bijoyEngine";
import type { KeyHintStep } from "@/lib/engines/banglaKeySequence";

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 420;
export const SHIELD_FLOOR_Y = 378;
export const RADAR_CENTER_X = ARENA_WIDTH / 2;
export const RADAR_CENTER_Y = 210;
export const RADAR_CORE_RADIUS = 30;
export const RADAR_SPAWN_RADIUS = 176;
export const MAX_HEARTS = 5;

export interface FallingTarget {
  id: number;
  spec: ArcadeTargetSpec;
  stepProgress: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  wrongFlash: number;
  angle: number; // radial angle in radar mode
}

export interface LaserEffect {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
  maxLife: number;
  skin: ArenaSkin;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: "circle" | "shard";
  rotation: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
  isMiss?: boolean;
}

export interface ArcadeRunState {
  status: "ready" | "playing" | "paused" | "won" | "lost";
  stageId: StageId;
  mode: ArcadeMode;
  skin: ArenaSkin;
  targets: FallingTarget[];
  lasers: LaserEffect[];
  particles: SparkParticle[];
  callouts: FloatingCallout[];
  lockedTargetId: number | null;
  turretAngle: number;
  score: number;
  combo: number;
  maxCombo: number;
  hearts: number;
  firedCount: number;
  spawnedCount: number;
  correctKeys: number;
  totalKeys: number;
  sessionMisses: Record<string, number>;
  elapsedSec: number;
  spawnTimerMs: number;
  nextEntityId: number;
  screenShake: number;
}

export function createInitialRunState(
  stageId: StageId,
  mode: ArcadeMode,
  skin: ArenaSkin
): ArcadeRunState {
  return {
    status: "ready",
    stageId,
    mode,
    skin,
    targets: [],
    lasers: [],
    particles: [],
    callouts: [],
    lockedTargetId: null,
    turretAngle: -Math.PI / 2,
    score: 0,
    combo: 0,
    maxCombo: 0,
    hearts: MAX_HEARTS,
    firedCount: 0,
    spawnedCount: 0,
    correctKeys: 0,
    totalKeys: 0,
    sessionMisses: {},
    elapsedSec: 0,
    spawnTimerMs: 0,
    nextEntityId: 1,
    screenShake: 0,
  };
}

/** Converts completed KeyHintSteps into BijoyKeyEvents for LiveKeyboardDeck. */
export function stepsToBijoyEvents(steps: KeyHintStep[]): BijoyKeyEvent[] {
  return steps.map((s) => {
    if (s.code.startsWith("Key")) {
      const ch = s.code.slice(3);
      return { key: s.shift ? ch.toUpperCase() : ch.toLowerCase(), shiftKey: s.shift };
    }
    if (s.code === "Digit7" && s.shift) return { key: "&", shiftKey: true };
    if (s.code.startsWith("Digit")) return { key: s.code.slice(5), shiftKey: false };
    if (s.code === "Backslash") return { key: s.shift ? "|" : "\\", shiftKey: s.shift };
    if (s.code === "Comma") return { key: s.shift ? "<" : ",", shiftKey: s.shift };
    if (s.code === "Period") return { key: s.shift ? ">" : ".", shiftKey: s.shift };
    if (s.code === "Slash") return { key: s.shift ? "?" : "/", shiftKey: s.shift };
    if (s.code === "Semicolon") return { key: s.shift ? ":" : ";", shiftKey: s.shift };
    if (s.code === "Minus") return { key: s.shift ? "_" : "-", shiftKey: s.shift };
    return { key: s.display, shiftKey: s.shift };
  });
}

function getTargetUrgency(target: FallingTarget, skin: ArenaSkin): number {
  if (skin === "radar") {
    const dist = Math.hypot(target.x - RADAR_CENTER_X, target.y - RADAR_CENTER_Y);
    // Smaller distance to core = higher urgency
    return -dist;
  }
  return target.y;
}

/** Selects locked target if active, otherwise picks the most urgent target on screen. */
export function selectCoachTarget(state: ArcadeRunState): FallingTarget | null {
  if (state.lockedTargetId !== null) {
    const found = state.targets.find((t) => t.id === state.lockedTargetId);
    if (found) return found;
  }
  if (state.targets.length === 0) return null;
  let best = state.targets[0];
  let bestUrgency = getTargetUrgency(best, state.skin);
  for (let i = 1; i < state.targets.length; i++) {
    const u = getTargetUrgency(state.targets[i], state.skin);
    if (u > bestUrgency) {
      best = state.targets[i];
      bestUrgency = u;
    }
  }
  return best;
}

export function spawnTarget(
  state: ArcadeRunState,
  pool: ArcadeTargetSpec[],
  rng: () => number = Math.random
): FallingTarget | null {
  if (pool.length === 0) return null;
  const stage = getStageDef(state.stageId);
  if (state.stageId !== "stage-6" && state.spawnedCount >= stage.targetCount) {
    return null;
  }

  // Pick a character not identical to top-most recent spawn if pool has > 1 option
  let spec = pool[Math.floor(rng() * pool.length)];
  if (pool.length > 1 && state.targets.length > 0) {
    const lastGlyph = state.targets[state.targets.length - 1].spec.glyph;
    if (spec.glyph === lastGlyph) {
      spec = pool[(pool.indexOf(spec) + 1) % pool.length];
    }
  }

  const speedScale =
    state.stageId === "stage-6"
      ? 1 + Math.min(0.85, state.firedCount * 0.015)
      : 1 + Math.min(0.28, state.firedCount * 0.012);
  const speed = stage.baseSpeed * speedScale;
  const id = state.nextEntityId++;

  let target: FallingTarget;
  if (state.skin === "radar") {
    // Pick radial angle spaced cleanly from recent outer blips
    let angle = rng() * Math.PI * 2;
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = rng() * Math.PI * 2;
      const tooClose = state.targets.some((t) => {
        const d = Math.hypot(
          t.x - (RADAR_CENTER_X + Math.cos(candidate) * RADAR_SPAWN_RADIUS),
          t.y - (RADAR_CENTER_Y + Math.sin(candidate) * RADAR_SPAWN_RADIUS)
        );
        return d < 96;
      });
      if (!tooClose) {
        angle = candidate;
        break;
      }
    }
    const startX = RADAR_CENTER_X + Math.cos(angle) * RADAR_SPAWN_RADIUS;
    const startY = RADAR_CENTER_Y + Math.sin(angle) * RADAR_SPAWN_RADIUS;
    const radialSpeed = speed * 0.62;
    target = {
      id,
      spec,
      stepProgress: 0,
      x: startX,
      y: startY,
      vx: -Math.cos(angle) * radialSpeed,
      vy: -Math.sin(angle) * radialSpeed,
      radius: 33,
      wrongFlash: 0,
      angle,
    };
  } else {
    const minX = 110;
    const maxX = ARENA_WIDTH - 155;
    let x = minX + rng() * (maxX - minX);
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidateX = minX + rng() * (maxX - minX);
      const overlapsTop = state.targets.some(
        (t) => t.y < 140 && Math.abs(t.x - candidateX) < 108
      );
      if (!overlapsTop) {
        x = candidateX;
        break;
      }
    }
    target = {
      id,
      spec,
      stepProgress: 0,
      x,
      y: 44,
      vx: 0,
      vy: speed,
      radius: 40,
      wrongFlash: 0,
      angle: -Math.PI / 2,
    };
  }

  state.targets.push(target);
  state.spawnedCount++;
  return target;
}

function addBurstParticles(
  state: ArcadeRunState,
  x: number,
  y: number,
  skin: ArenaSkin,
  rng: () => number
): void {
  const palette =
    skin === "radar"
      ? ["#D97757", "#38BDF8", "#FFE4D6", "#7DD3FC"]
      : ["#D97757", "#FDA487", "#FDE68A", "#FFFFFF"];

  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (rng() - 0.5) * 0.4;
    const mag = 90 + rng() * 170;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * mag,
      vy: Math.sin(a) * mag - (skin === "radar" ? 0 : 45),
      size: 2.5 + rng() * 4,
      color: palette[i % palette.length],
      life: 0.48 + rng() * 0.16,
      maxLife: 0.56,
      shape: i % 3 === 0 ? "shard" : "circle",
      rotation: rng() * Math.PI * 2,
    });
  }
}

export interface KeystrokeOutcome {
  matched: boolean;
  fired: boolean;
  missed: boolean;
  stageCleared: boolean;
  comboAfter: number;
  pointsEarned: number;
  targetGlyph?: string;
}

export function processArcadeKeystroke(
  state: ArcadeRunState,
  input: ArcadeKeyInput,
  rng: () => number = Math.random
): KeystrokeOutcome {
  if (state.status !== "playing") {
    return {
      matched: false,
      fired: false,
      missed: false,
      stageCleared: false,
      comboAfter: state.combo,
      pointsEarned: 0,
    };
  }

  state.totalKeys++;

  // If currently mid-sequence on a locked multi-step target, check its next step strictly
  let target: FallingTarget | null = null;
  if (state.lockedTargetId !== null) {
    target = state.targets.find((t) => t.id === state.lockedTargetId) ?? null;
    if (!target) state.lockedTargetId = null;
  }

  if (target) {
    const expected = target.spec.steps[target.stepProgress];
    if (!expected || !doesKeyMatchStep(input, expected, state.mode)) {
      target.wrongFlash = 1;
      state.combo = 0;
      state.sessionMisses[target.spec.glyph] = (state.sessionMisses[target.spec.glyph] ?? 0) + 1;
      return {
        matched: false,
        fired: false,
        missed: true,
        stageCleared: false,
        comboAfter: 0,
        pointsEarned: 0,
        targetGlyph: target.spec.glyph,
      };
    }
  } else {
    // Pick most urgent target on screen whose first key step matches
    let bestUrgency = -Infinity;
    for (const candidate of state.targets) {
      const firstStep = candidate.spec.steps[0];
      if (firstStep && doesKeyMatchStep(input, firstStep, state.mode)) {
        const urgency = getTargetUrgency(candidate, state.skin);
        if (urgency > bestUrgency) {
          bestUrgency = urgency;
          target = candidate;
        }
      }
    }

    if (!target) {
      state.combo = 0;
      const urgent = selectCoachTarget(state);
      if (urgent) {
        urgent.wrongFlash = 0.7;
        state.sessionMisses[urgent.spec.glyph] =
          (state.sessionMisses[urgent.spec.glyph] ?? 0) + 1;
      }
      return {
        matched: false,
        fired: false,
        missed: true,
        stageCleared: false,
        comboAfter: 0,
        pointsEarned: 0,
        targetGlyph: urgent?.spec.glyph,
      };
    }
  }

  // Matched next key step on `target`!
  state.correctKeys++;
  target.stepProgress++;
  state.lockedTargetId = target.id;

  const emitterX = state.skin === "radar" ? RADAR_CENTER_X : ARENA_WIDTH / 2;
  const emitterY = state.skin === "radar" ? RADAR_CENTER_Y : SHIELD_FLOOR_Y + 4;
  state.turretAngle = Math.atan2(target.y - emitterY, target.x - emitterX);

  if (target.stepProgress < target.spec.steps.length) {
    // Partial progress on multi-key target (e.g. 'k' toward 'খ [kh]')
    return {
      matched: true,
      fired: false,
      missed: false,
      stageCleared: false,
      comboAfter: state.combo,
      pointsEarned: 0,
      targetGlyph: target.spec.glyph,
    };
  }

  // Final keystroke completes target -> fire laser & destroy target!
  state.combo++;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  const points = computeDestroyPoints(target.spec.steps.length, state.combo);
  state.score += points;
  state.firedCount++;
  state.lockedTargetId = null;
  state.targets = state.targets.filter((t) => t.id !== target.id);

  state.lasers.push({
    id: state.nextEntityId++,
    fromX: emitterX,
    fromY: emitterY,
    toX: target.x,
    toY: target.y,
    life: 0.24,
    maxLife: 0.24,
    skin: state.skin,
  });

  addBurstParticles(state, target.x, target.y, state.skin, rng);

  state.callouts.push({
    x: target.x + 18,
    y: target.y - 18,
    vy: -42,
    text: state.combo >= 3 ? `+${points} x${state.combo}!` : `+${points}!`,
    life: 0.72,
    maxLife: 0.72,
  });

  const stage = getStageDef(state.stageId);
  const stageCleared =
    state.stageId !== "stage-6" &&
    state.spawnedCount >= stage.targetCount &&
    state.targets.length === 0;
  if (stageCleared) {
    state.status = "won";
  }

  return {
    matched: true,
    fired: true,
    missed: false,
    stageCleared,
    comboAfter: state.combo,
    pointsEarned: points,
    targetGlyph: target.spec.glyph,
  };
}

export interface FrameStepResult {
  breachedGlyphs: string[];
  stageCleared: boolean;
  gameOver: boolean;
}

/** Advances simulation by `dtSec` seconds (capped for tab-switch safety). */
export function advanceArcadeFrame(
  state: ArcadeRunState,
  dtSec: number,
  pool: ArcadeTargetSpec[],
  rng: () => number = Math.random
): FrameStepResult {
  if (state.status !== "playing") {
    return { breachedGlyphs: [], stageCleared: false, gameOver: false };
  }

  const clampedDt = Math.min(0.05, Math.max(0, dtSec));
  state.elapsedSec += clampedDt;
  state.spawnTimerMs -= clampedDt * 1000;
  state.screenShake = Math.max(0, state.screenShake - clampedDt * 5);

  const stage = getStageDef(state.stageId);
  const canSpawnMore =
    state.stageId === "stage-6" || state.spawnedCount < stage.targetCount;

  if (canSpawnMore && (state.targets.length === 0 || state.spawnTimerMs <= 0)) {
    const maxConcurrent = state.stageId === "stage-1" ? 4 : 5;
    if (state.targets.length < maxConcurrent) {
      spawnTarget(state, pool, rng);
      const wavePace =
        state.stageId === "stage-6"
          ? Math.max(920, stage.spawnIntervalMs - state.firedCount * 14)
          : stage.spawnIntervalMs;
      state.spawnTimerMs = wavePace;
    }
  }

  // Move active targets & check defense shield breach
  const breachedGlyphs: string[] = [];
  const surviving: FallingTarget[] = [];

  for (const t of state.targets) {
    t.x += t.vx * clampedDt;
    t.y += t.vy * clampedDt;
    t.wrongFlash = Math.max(0, t.wrongFlash - clampedDt * 3.5);

    const breached =
      state.skin === "radar"
        ? Math.hypot(t.x - RADAR_CENTER_X, t.y - RADAR_CENTER_Y) <= RADAR_CORE_RADIUS + 18
        : t.y + t.radius >= SHIELD_FLOOR_Y;

    if (breached) {
      breachedGlyphs.push(t.spec.glyph);
      state.hearts = Math.max(0, state.hearts - 1);
      state.combo = 0;
      state.screenShake = 1;
      state.sessionMisses[t.spec.glyph] = (state.sessionMisses[t.spec.glyph] ?? 0) + 1;
      if (state.lockedTargetId === t.id) state.lockedTargetId = null;

      state.callouts.push({
        x: t.x,
        y: Math.min(t.y, SHIELD_FLOOR_Y - 24),
        vy: -30,
        text: `MISSED ${t.spec.glyph}`,
        life: 0.85,
        maxLife: 0.85,
        isMiss: true,
      });
    } else {
      surviving.push(t);
    }
  }
  state.targets = surviving;

  // Step lasers, particles & floating callouts
  state.lasers = state.lasers
    .map((l) => ({ ...l, life: l.life - clampedDt }))
    .filter((l) => l.life > 0);

  state.particles = state.particles
    .map((p) => ({
      ...p,
      x: p.x + p.vx * clampedDt,
      y: p.y + p.vy * clampedDt,
      vy: p.vy + (state.skin === "radar" ? 0 : 210 * clampedDt),
      life: p.life - clampedDt,
    }))
    .filter((p) => p.life > 0);

  state.callouts = state.callouts
    .map((c) => ({
      ...c,
      y: c.y + c.vy * clampedDt,
      life: c.life - clampedDt,
    }))
    .filter((c) => c.life > 0);

  let gameOver = false;
  let stageCleared = false;
  if (state.hearts <= 0) {
    state.status = "lost";
    gameOver = true;
  } else if (
    state.stageId !== "stage-6" &&
    state.spawnedCount >= stage.targetCount &&
    state.targets.length === 0
  ) {
    state.status = "won";
    stageCleared = true;
  }

  return { breachedGlyphs, stageCleared, gameOver };
}
