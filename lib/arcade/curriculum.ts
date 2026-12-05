import {
  clusterToAvroRoman,
  decomposeBijoyCluster,
  romanCharToStep,
  type KeyHintStep,
} from "@/lib/engines/banglaKeySequence";
import type { KeyboardMode } from "@/lib/types";

export type ArcadeMode = KeyboardMode; // "english" | "avro" | "bijoy"
export type ArenaSkin = "cosmic" | "radar";
export type StageId =
  | "stage-1"
  | "stage-2"
  | "stage-3"
  | "stage-4"
  | "stage-5"
  | "stage-6"
  | "weak-keys";

export interface ArcadeStageDef {
  id: StageId;
  number: number;
  title: string;
  subtitle: string;
  targetCount: number;
  baseSpeed: number; // px per second for vertical drop (cosmic), scaled cleanly for radar
  spawnIntervalMs: number;
}

export interface ArcadeTargetSpec {
  glyph: string;
  steps: KeyHintStep[];
  hintText: string;
  coachNote: string;
}

export const ARCADE_STAGES: ArcadeStageDef[] = [
  {
    id: "stage-1",
    number: 1,
    title: "Foundation",
    subtitle: "Vowels & first home keys",
    targetCount: 16,
    baseSpeed: 46,
    spawnIntervalMs: 2150,
  },
  {
    id: "stage-2",
    number: 2,
    title: "Core Letters",
    subtitle: "Essential consonants & QWERTY",
    targetCount: 22,
    baseSpeed: 54,
    spawnIntervalMs: 1950,
  },
  {
    id: "stage-3",
    number: 3,
    title: "Nukta & Digits",
    subtitle: "Rare signs, ড়-য় & ০–৯",
    targetCount: 24,
    baseSpeed: 60,
    spawnIntervalMs: 1850,
  },
  {
    id: "stage-4",
    number: 4,
    title: "Vowel Kars",
    subtitle: "কার, ফলা & split ওকার",
    targetCount: 24,
    baseSpeed: 56,
    spawnIntervalMs: 2100,
  },
  {
    id: "stage-5",
    number: 5,
    title: "Conjuncts",
    subtitle: "Essential যুক্তবর্ণ clusters",
    targetCount: 22,
    baseSpeed: 52,
    spawnIntervalMs: 2300,
  },
  {
    id: "stage-6",
    number: 6,
    title: "Endless Survival",
    subtitle: "All characters · speed ramps up",
    targetCount: 999,
    baseSpeed: 58,
    spawnIntervalMs: 1850,
  },
];

const ENGLISH_POOLS: Record<Exclude<StageId, "weak-keys">, string[]> = {
  "stage-1": ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  "stage-2": ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "z", "x", "c", "v", "b", "n", "m"],
  "stage-3": ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ",", ".", ";", "-", "A", "S", "K"],
  "stage-4": ["an", "in", "on", "at", "to", "go", "it", "is", "no", "up", "by", "we", "me"],
  "stage-5": ["th", "ch", "sh", "st", "pr", "tr", "cr", "nd", "mp", "Th", "Sh"],
  "stage-6": [],
};

const BANGLA_POOLS: Record<Exclude<StageId, "weak-keys">, string[]> = {
  "stage-1": ["অ", "আ", "ই", "উ", "এ", "ও", "ক", "ম", "ব", "স", "ন", "ল"],
  "stage-2": ["খ", "গ", "ঘ", "চ", "ছ", "জ", "ট", "ঠ", "ড", "ত", "থ", "দ", "ধ", "প", "ফ", "ভ", "য", "র", "শ", "ষ", "হ"],
  "stage-3": ["ঙ", "ঞ", "ণ", "ঝ", "ড়", "ঢ়", "য়", "ৎ", "ং", "ঃ", "ঁ", "ঋ", "ঈ", "ঊ", "ঐ", "ঔ", "০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"],
  "stage-4": ["বা", "কা", "মা", "লা", "কি", "দি", "নি", "বে", "কে", "কো", "নো", "গৌ", "বো", "কু", "মু"],
  "stage-5": ["ক্ত", "ক্ষ", "জ্ঞ", "ন্দ", "স্ত", "স্ব", "প্র", "ক্র", "ম্প", "র্ম"],
  "stage-6": [],
};

const ENGLISH_FINGER_HINT: Record<string, string> = {
  q: "Left pinky · top row",
  a: "Left pinky · home row",
  z: "Left pinky · bottom row",
  w: "Left ring · top row",
  s: "Left ring · home row",
  x: "Left ring · bottom row",
  e: "Left middle · top row",
  d: "Left middle · home row",
  c: "Left middle · bottom row",
  r: "Left index · top row",
  t: "Left index reach",
  f: "Left index · home anchor",
  g: "Left index reach",
  v: "Left index · bottom row",
  b: "Left index reach",
  y: "Right index reach",
  u: "Right index · top row",
  h: "Right index reach",
  j: "Right index · home anchor",
  n: "Right index reach",
  m: "Right index · bottom row",
  i: "Right middle · top row",
  k: "Right middle · home row",
  o: "Right ring · top row",
  l: "Right ring · home row",
  p: "Right pinky · top row",
};

export function getStageDef(stageId: StageId): ArcadeStageDef {
  if (stageId === "weak-keys") {
    return {
      id: "weak-keys",
      number: 0,
      title: "Weak Letters Drill",
      subtitle: "Targeted practice from past misses",
      targetCount: 16,
      baseSpeed: 48,
      spawnIntervalMs: 2100,
    };
  }
  return ARCADE_STAGES.find((s) => s.id === stageId) ?? ARCADE_STAGES[0];
}

export function getStagePool(
  stageId: StageId,
  mode: ArcadeMode,
  weakMap?: Record<string, number>
): string[] {
  if (stageId === "weak-keys") {
    const entries = Object.entries(weakMap ?? {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([glyph]) => glyph);
    if (entries.length > 0) return entries;
    // Fallback cleanly to Stage 1 if no weak misses recorded yet
    return mode === "english" ? ENGLISH_POOLS["stage-1"] : BANGLA_POOLS["stage-1"];
  }

  const source = mode === "english" ? ENGLISH_POOLS : BANGLA_POOLS;
  if (stageId === "stage-6") {
    return [
      ...source["stage-1"],
      ...source["stage-2"],
      ...source["stage-3"],
      ...source["stage-4"],
      ...source["stage-5"],
    ];
  }
  return source[stageId];
}

function formatStepHintText(steps: KeyHintStep[], mode: ArcadeMode): string {
  if (steps.length === 0) return "";
  if (mode === "bijoy") {
    return steps.map((s) => s.keyLabel).join(" → ");
  }
  // In Avro/English, keep clean readable sequence while flagging Shift explicitly when uppercase
  if (mode === "avro" && steps.some((s) => s.shift)) {
    return steps.map((s) => (s.shift ? s.keyLabel : s.display)).join(" + ");
  }
  return steps.map((s) => s.display).join("");
}

function buildCoachNote(glyph: string, steps: KeyHintStep[], mode: ArcadeMode): string {
  if (mode === "english") {
    if (glyph.length === 1) {
      const lower = glyph.toLowerCase();
      if (glyph !== lower) return `Hold Shift + ${lower.toUpperCase()} (${ENGLISH_FINGER_HINT[lower] ?? "number/shift"})`;
      return ENGLISH_FINGER_HINT[lower] ?? "Precision key · keep wrists floating";
    }
    return `Combo sequence: press ${steps.map((s) => s.display).join(" → ")}`;
  }

  if (mode === "avro") {
    const roman = steps.map((s) => s.display).join("");
    const hasShift = steps.some((s) => s.shift);
    if (hasShift) {
      const upperParts = steps.filter((s) => s.shift).map((s) => s.display).join(", ");
      return `Avro phonetic: "${roman}" (uses Shift for ${upperParts})`;
    }
    if (steps.length > 1) {
      return `Avro phonetic: type ${steps.map((s) => s.display).join(" then ")} ("${roman}")`;
    }
    return `Avro phonetic: single key "${roman}"`;
  }

  // Bijoy Bayanno
  if (steps.length === 1) {
    return steps[0].shift
      ? `Bijoy shifted key: hold Shift + ${steps[0].code.replace("Key", "").replace("Digit", "")}`
      : `Bijoy direct key: press ${steps[0].keyLabel}`;
  }
  if (glyph.includes("ো") || glyph.includes("ৌ") || glyph.includes("ি") || glyph.includes("ে") || glyph.includes("ৈ")) {
    return `Bijoy vowel order: pre-kar → base → suffix (${steps.map((s) => s.keyLabel).join(" → ")})`;
  }
  return `Bijoy sequence: ${steps.map((s) => s.keyLabel).join(" → ")}`;
}

export function buildArcadeTarget(glyph: string, mode: ArcadeMode): ArcadeTargetSpec {
  let steps: KeyHintStep[] = [];

  if (mode === "english") {
    steps = Array.from(glyph).map(romanCharToStep);
  } else if (mode === "avro") {
    const roman = clusterToAvroRoman(glyph);
    steps = Array.from(roman).map(romanCharToStep);
  } else {
    steps = decomposeBijoyCluster(glyph);
  }

  return {
    glyph,
    steps,
    hintText: formatStepHintText(steps, mode),
    coachNote: buildCoachNote(glyph, steps, mode),
  };
}

export function buildStageCatalog(
  stageId: StageId,
  mode: ArcadeMode,
  weakMap?: Record<string, number>
): ArcadeTargetSpec[] {
  return getStagePool(stageId, mode, weakMap)
    .map((glyph) => buildArcadeTarget(glyph, mode))
    .filter((spec) => spec.steps.length > 0);
}

const IGNORED_MODIFIER_CODES = new Set([
  "ShiftLeft",
  "ShiftRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
  "CapsLock",
  "Tab",
  "NumLock",
  "ScrollLock",
]);

export function isIgnoredModifierKey(code: string): boolean {
  return IGNORED_MODIFIER_CODES.has(code);
}

export interface ArcadeKeyInput {
  code?: string;
  key?: string;
  shiftKey?: boolean;
}

/**
 * Checks whether a physical keyboard event (or mobile text fallback) matches
 * the expected step of a falling target.
 */
export function doesKeyMatchStep(
  input: ArcadeKeyInput,
  step: KeyHintStep,
  mode: ArcadeMode
): boolean {
  if (input.code && input.code === step.code) {
    return Boolean(input.shiftKey) === step.shift;
  }
  // Fallback only when no physical event code is available (e.g. mobile soft keyboard)
  if (!input.code && input.key && mode !== "bijoy") {
    return input.key === step.display;
  }
  return false;
}

/** Calculates score reward & combo multiplier for destroying an arcade target. */
export function computeDestroyPoints(stepsCount: number, comboAfterHit: number): number {
  const base = 100 + Math.max(0, stepsCount - 1) * 35;
  const multiplier = 1 + Math.min(4, Math.floor((Math.max(1, comboAfterHit) - 1) / 3)) * 0.25;
  return Math.round(base * multiplier);
}

/** Maps final accuracy & clears into 1-3 mastery stars on stage completion. */
export function computeStageStars(
  cleared: boolean,
  accuracy: number,
  heartsLeft: number
): 1 | 2 | 3 {
  if (!cleared) return 1;
  if (accuracy >= 92 && heartsLeft >= 4) return 3;
  if (accuracy >= 80 && heartsLeft >= 2) return 2;
  return 1;
}
