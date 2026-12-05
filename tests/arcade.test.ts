import { describe, it, expect } from "vitest";
import {
  ARCADE_STAGES,
  buildArcadeTarget,
  buildStageCatalog,
  computeDestroyPoints,
  computeStageStars,
  isIgnoredModifierKey,
  type ArcadeMode,
} from "../lib/arcade/curriculum";
import {
  MAX_HEARTS,
  RADAR_CENTER_X,
  RADAR_CENTER_Y,
  RADAR_CORE_RADIUS,
  SHIELD_FLOOR_Y,
  advanceArcadeFrame,
  createInitialRunState,
  processArcadeKeystroke,
  spawnTarget,
} from "../lib/arcade/engine";

describe("Arcade Curriculum & Key Sequence Mapping", () => {
  const modes: ArcadeMode[] = ["english", "avro", "bijoy"];

  it("generates non-empty valid target pools across all 6 stages and 3 modes", () => {
    for (const mode of modes) {
      for (const stage of ARCADE_STAGES) {
        const catalog = buildStageCatalog(stage.id, mode);
        expect(catalog.length).toBeGreaterThan(0);
        for (const item of catalog) {
          expect(item.steps.length).toBeGreaterThan(0);
          expect(item.hintText.length).toBeGreaterThan(0);
          for (const s of item.steps) {
            expect(s.code).toBeTruthy();
          }
        }
      }
    }
  });

  it("maps punctuation & beginner Avro / Bijoy targets accurately", () => {
    const semi = buildArcadeTarget(";", "english");
    expect(semi.steps[0]?.code).toBe("Semicolon");
    expect(semi.steps[0]?.shift).toBe(false);

    const avroKha = buildArcadeTarget("খ", "avro");
    expect(avroKha.steps.map((s) => `${s.shift ? "Shift+" : ""}${s.code}`)).toEqual([
      "KeyK",
      "KeyH",
    ]);

    const avroKo = buildArcadeTarget("কো", "avro");
    expect(avroKo.steps.map((s) => `${s.shift ? "Shift+" : ""}${s.code}`)).toEqual([
      "KeyK",
      "Shift+KeyO",
    ]);

    const bijoyKha = buildArcadeTarget("খ", "bijoy");
    expect(bijoyKha.steps.map((s) => `${s.shift ? "Shift+" : ""}${s.code}`)).toEqual([
      "Shift+KeyJ",
    ]);

    const bijoyKo = buildArcadeTarget("কো", "bijoy");
    expect(bijoyKo.steps.map((s) => s.code)).toEqual(["KeyC", "KeyJ", "KeyF"]);

    const bijoyKta = buildArcadeTarget("ক্ত", "bijoy");
    expect(bijoyKta.steps.map((s) => s.code)).toEqual(["KeyJ", "KeyG", "KeyK"]);
  });

  it("treats modifier-only keys as ignored so holding Shift never penalizes beginners", () => {
    expect(isIgnoredModifierKey("ShiftLeft")).toBe(true);
    expect(isIgnoredModifierKey("ShiftRight")).toBe(true);
    expect(isIgnoredModifierKey("ControlLeft")).toBe(true);
    expect(isIgnoredModifierKey("KeyJ")).toBe(false);
  });
});

describe("Arcade Engine Physics, Targeting & Scoring", () => {
  it("locks onto multi-step Avro target, fires laser on completion, and increments combo", () => {
    const state = createInitialRunState("stage-2", "avro", "cosmic");
    state.status = "playing";
    const pool = [buildArcadeTarget("খ", "avro")];
    const target = spawnTarget(state, pool, () => 0.5);
    expect(target).not.toBeNull();

    // First step: 'k' -> partial lock, not yet destroyed
    const step1 = processArcadeKeystroke(state, { code: "KeyK", key: "k", shiftKey: false }, () => 0.5);
    expect(step1.matched).toBe(true);
    expect(step1.fired).toBe(false);
    expect(state.lockedTargetId).toBe(target!.id);
    expect(target!.stepProgress).toBe(1);

    // Wrong second step: 'm' -> flashes error, records weak miss, resets combo
    const bad = processArcadeKeystroke(state, { code: "KeyM", key: "m", shiftKey: false }, () => 0.5);
    expect(bad.matched).toBe(false);
    expect(bad.missed).toBe(true);
    expect(state.sessionMisses["খ"]).toBe(1);

    // Second step: 'h' -> completes 'খ' and destroys it with laser + particles
    const step2 = processArcadeKeystroke(state, { code: "KeyH", key: "h", shiftKey: false }, () => 0.5);
    expect(step2.matched).toBe(true);
    expect(step2.fired).toBe(true);
    expect(step2.pointsEarned).toBe(computeDestroyPoints(2, 1));
    expect(state.targets.length).toBe(0);
    expect(state.lasers.length).toBe(1);
    expect(state.particles.length).toBeGreaterThan(0);
  });

  it("prioritizes the lowest falling target when two targets share a first keystroke", () => {
    const state = createInitialRunState("stage-1", "avro", "cosmic");
    state.status = "playing";
    const kaTop = spawnTarget(state, [buildArcadeTarget("ক", "avro")], () => 0.2)!;
    kaTop.y = 120;
    const kaBottom = spawnTarget(state, [buildArcadeTarget("ক", "avro")], () => 0.8)!;
    kaBottom.y = 360;

    processArcadeKeystroke(state, { code: "KeyK", key: "k", shiftKey: false }, () => 0.5);
    expect(state.targets.map((t) => t.id)).toEqual([kaTop.id]);
  });

  it("deducts hearts when vertical targets hit shield or radar targets breach core", () => {
    // Vertical (Cosmic)
    const vertical = createInitialRunState("stage-1", "english", "cosmic");
    vertical.status = "playing";
    const poolEn = [buildArcadeTarget("a", "english")];
    const t = spawnTarget(vertical, poolEn, () => 0.5)!;
    t.y = SHIELD_FLOOR_Y - t.radius + 2;

    const frameRes = advanceArcadeFrame(vertical, 0.03, poolEn, () => 0.5);
    expect(frameRes.breachedGlyphs).toEqual(["a"]);
    expect(vertical.hearts).toBe(MAX_HEARTS - 1);
    expect(vertical.sessionMisses["a"]).toBe(1);

    // Radial (Radar)
    const radar = createInitialRunState("stage-1", "english", "radar");
    radar.status = "playing";
    const rt = spawnTarget(radar, poolEn, () => 0.5)!;
    rt.x = RADAR_CENTER_X + RADAR_CORE_RADIUS;
    rt.y = RADAR_CENTER_Y;

    const radarRes = advanceArcadeFrame(radar, 0.03, poolEn, () => 0.5);
    expect(radarRes.breachedGlyphs).toEqual(["a"]);
    expect(radar.hearts).toBe(MAX_HEARTS - 1);
  });

  it("computes 1-3 stage stars based on accuracy and remaining hearts", () => {
    expect(computeStageStars(true, 96, 5)).toBe(3);
    expect(computeStageStars(true, 85, 3)).toBe(2);
    expect(computeStageStars(true, 72, 1)).toBe(1);
    expect(computeStageStars(false, 95, 0)).toBe(1);
  });
});
