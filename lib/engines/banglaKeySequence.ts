import type { BijoyKeyEvent } from "@/lib/engines/bijoyEngine";
import { transliterateAvro } from "@/lib/engines/avroEngine";
import { normalizeText, splitGraphemes } from "@/lib/engines/graphemeEngine";
import type { InputPipelineSource } from "@/lib/types";

export interface KeyHintStep {
  code: string;
  shift: boolean;
  keyLabel: string;
  display: string;
}

export interface DeckHintState {
  next: KeyHintStep | null;
  clusterLabel: string;
  clusterSteps: KeyHintStep[];
  activeStepIndex: number;
  isTypo: boolean;
}

interface GlyphMapSpec {
  steps: KeyHintStep[];
}

function step(code: string, keyLabel: string, display: string, shift = false): KeyHintStep {
  return { code, shift, keyLabel, display };
}

const BACKSPACE_STEP = step("Backspace", "⌫", "Backspace");
const SPACE_STEP = step("Space", "Space", "Space");

const CONSONANT_STEPS: Record<string, KeyHintStep> = {
  ক: step("KeyJ", "J", "ক"),
  খ: step("KeyJ", "Shift+J", "খ", true),
  গ: step("KeyO", "O", "গ"),
  ঘ: step("KeyO", "Shift+O", "ঘ", true),
  ঙ: step("KeyQ", "Q", "ঙ"),
  চ: step("KeyY", "Y", "চ"),
  ছ: step("KeyY", "Shift+Y", "ছ", true),
  জ: step("KeyU", "U", "জ"),
  ঝ: step("KeyU", "Shift+U", "ঝ", true),
  ঞ: step("KeyI", "Shift+I", "ঞ", true),
  ট: step("KeyT", "T", "ট"),
  ঠ: step("KeyT", "Shift+T", "ঠ", true),
  ড: step("KeyE", "E", "ড"),
  ঢ: step("KeyE", "Shift+E", "ঢ", true),
  ণ: step("KeyB", "Shift+B", "ণ", true),
  ত: step("KeyK", "K", "ত"),
  থ: step("KeyK", "Shift+K", "থ", true),
  দ: step("KeyL", "L", "দ"),
  ধ: step("KeyL", "Shift+L", "ধ", true),
  ন: step("KeyB", "B", "ন"),
  প: step("KeyR", "R", "প"),
  ফ: step("KeyR", "Shift+R", "ফ", true),
  ব: step("KeyH", "H", "ব"),
  ভ: step("KeyH", "Shift+H", "ভ", true),
  ম: step("KeyM", "M", "ম"),
  য: step("KeyW", "W", "য"),
  র: step("KeyV", "V", "র"),
  ল: step("KeyV", "Shift+V", "ল", true),
  শ: step("KeyM", "Shift+M", "শ", true),
  ষ: step("KeyN", "Shift+N", "ষ", true),
  স: step("KeyN", "N", "স"),
  হ: step("KeyI", "I", "হ"),
  "ড\u09BC": step("KeyP", "P", "ড়"),
  "ঢ\u09BC": step("KeyP", "Shift+P", "ঢ়", true),
  "য\u09BC": step("KeyW", "Shift+W", "য়", true),
};

const HASANTA_STEP = step("KeyG", "G", "্");
const REPH_STEP = step("KeyA", "Shift+A", "র্", true);
const RA_PHALA_STEP = step("KeyZ", "Z", "্র");
const YA_PHALA_STEP = step("KeyZ", "Shift+Z", "্য", true);

const PRE_KAR_STEPS: Record<string, KeyHintStep> = {
  "ি": step("KeyD", "D", "ি"),
  "ে": step("KeyC", "C", "ে"),
  "ৈ": step("KeyC", "Shift+C", "ৈ", true),
};

const POST_KAR_STEPS: Record<string, KeyHintStep> = {
  "া": step("KeyF", "F", "া"),
  "ী": step("KeyD", "Shift+D", "ী", true),
  "ু": step("KeyS", "S", "ু"),
  "ূ": step("KeyS", "Shift+S", "ূ", true),
  "ৃ": step("KeyA", "A", "ৃ"),
  "ৗ": step("KeyX", "Shift+X", "ৗ", true),
};

const SIGN_AND_MISC_STEPS: Record<string, KeyHintStep> = {
  "ং": step("KeyQ", "Shift+Q", "ং", true),
  "ঃ": step("Backslash", "Shift+\\", "ঃ", true),
  "ঁ": step("Digit7", "Shift+7", "ঁ", true),
  "ৎ": step("Backslash", "\\", "ৎ"),
  "।": step("KeyG", "Shift+G", "।", true),
  "০": step("Digit0", "0", "০"),
  "১": step("Digit1", "1", "১"),
  "২": step("Digit2", "2", "২"),
  "৩": step("Digit3", "3", "৩"),
  "৪": step("Digit4", "4", "৪"),
  "৫": step("Digit5", "5", "৫"),
  "৬": step("Digit6", "6", "৬"),
  "৭": step("Digit7", "7", "৭"),
  "৮": step("Digit8", "8", "৮"),
  "৯": step("Digit9", "9", "৯"),
  ",": step("Comma", ",", ","),
  ".": step("Period", ".", "."),
  "-": step("Minus", "-", "-"),
  "/": step("Slash", "/", "/"),
  "?": step("Slash", "Shift+/", "?", true),
  ";": step("Semicolon", ";", ";"),
  ":": step("Semicolon", "Shift+;", ":", true),
};

const INDEPENDENT_VOWEL_STEPS: Record<string, GlyphMapSpec> = {
  অ: { steps: [step("KeyF", "Shift+F", "অ", true)] },
  আ: { steps: [HASANTA_STEP, step("KeyF", "F", "আ")] },
  ই: { steps: [HASANTA_STEP, step("KeyD", "D", "ই")] },
  ঈ: { steps: [HASANTA_STEP, step("KeyD", "Shift+D", "ঈ", true)] },
  উ: { steps: [HASANTA_STEP, step("KeyS", "S", "উ")] },
  ঊ: { steps: [HASANTA_STEP, step("KeyS", "Shift+S", "ঊ", true)] },
  ঋ: { steps: [HASANTA_STEP, step("KeyA", "A", "ঋ")] },
  এ: { steps: [HASANTA_STEP, step("KeyC", "C", "এ")] },
  ঐ: { steps: [HASANTA_STEP, step("KeyC", "Shift+C", "ঐ", true)] },
  ও: { steps: [step("KeyX", "X", "ও")] },
  ঔ: { steps: [HASANTA_STEP, step("KeyX", "Shift+X", "ঔ", true)] },
};

/**
 * Splits a normalized Bangla cluster into atomic Unicode units, keeping nukta
 * letters (ড়, ঢ়, য়) combined and expanding split vowels (ো -> ে + া, ৌ -> ে + ৗ).
 */
export function tokenizeClusterUnits(cluster: string): string[] {
  const norm = normalizeText(cluster)
    .replace(/\u09CB/g, "\u09C7\u09BE") // ো -> ে + া
    .replace(/\u09CC/g, "\u09C7\u09D7"); // ৌ -> ে + ৗ

  const rawChars = Array.from(norm);
  const units: string[] = [];

  for (let i = 0; i < rawChars.length; i++) {
    const ch = rawChars[i];
    if (ch === "\u200D" || ch === "\u200C") continue;
    if (i + 1 < rawChars.length && rawChars[i + 1] === "\u09BC") {
      units.push(ch + "\u09BC");
      i++;
      continue;
    }
    units.push(ch);
  }
  return units;
}

/** Decomposes one Bangla grapheme cluster into Bijoy physical typing order. */
export function decomposeBijoyCluster(cluster: string): KeyHintStep[] {
  const units = tokenizeClusterUnits(cluster);
  if (units.length === 0) return [];

  // 1. Standalone independent vowel (+ optional signs like চাঁ / উঁ)
  if (units[0] in INDEPENDENT_VOWEL_STEPS) {
    const steps: KeyHintStep[] = [...INDEPENDENT_VOWEL_STEPS[units[0]].steps];
    for (let i = 1; i < units.length; i++) {
      const signStep = POST_KAR_STEPS[units[i]] ?? SIGN_AND_MISC_STEPS[units[i]];
      if (signStep) steps.push(signStep);
    }
    return steps;
  }

  // 2. Standalone sign, digit, খণ্ড-ত, or punctuation
  if (units.length === 1 && units[0] in SIGN_AND_MISC_STEPS) {
    return [SIGN_AND_MISC_STEPS[units[0]]];
  }

  // 3. Consonant / conjunct cluster
  let idx = 0;
  let hasReph = false;
  const hasZwj = cluster.includes("\u200D");

  // Detect leading Reph: র + ্ + consonant (not র‍্য with explicit ZWJ)
  if (
    !hasZwj &&
    units.length >= 3 &&
    units[0] === "র" &&
    units[1] === "\u09CD" &&
    units[2] in CONSONANT_STEPS
  ) {
    hasReph = true;
    idx = 2;
  }

  const spineUnits: string[] = [];
  const preKars: KeyHintStep[] = [];
  const postKars: KeyHintStep[] = [];
  const signs: KeyHintStep[] = [];

  while (idx < units.length) {
    const u = units[idx];
    if (u in PRE_KAR_STEPS) {
      preKars.push(PRE_KAR_STEPS[u]);
    } else if (u in POST_KAR_STEPS) {
      postKars.push(POST_KAR_STEPS[u]);
    } else if (u in SIGN_AND_MISC_STEPS) {
      signs.push(SIGN_AND_MISC_STEPS[u]);
    } else if (u === "\u09CD" || u in CONSONANT_STEPS) {
      spineUnits.push(u);
    }
    idx++;
  }

  // Pop trailing phalas (্র / ্য) from the spine (inner-to-outer preserved)
  const phalaSteps: KeyHintStep[] = [];
  while (spineUnits.length >= 3 && spineUnits[spineUnits.length - 2] === "\u09CD") {
    const tailCons = spineUnits[spineUnits.length - 1];
    if (tailCons === "র") {
      spineUnits.splice(spineUnits.length - 2, 2);
      phalaSteps.unshift(RA_PHALA_STEP);
    } else if (tailCons === "য") {
      spineUnits.splice(spineUnits.length - 2, 2);
      phalaSteps.unshift(YA_PHALA_STEP);
    } else {
      break;
    }
  }

  const spineSteps: KeyHintStep[] = [];
  for (const su of spineUnits) {
    if (su === "\u09CD") {
      spineSteps.push(HASANTA_STEP);
    } else if (su in CONSONANT_STEPS) {
      spineSteps.push(CONSONANT_STEPS[su]);
    }
  }

  return [
    ...preKars,
    ...spineSteps,
    ...phalaSteps,
    ...(hasReph ? [REPH_STEP] : []),
    ...postKars,
    ...signs,
  ];
}

export interface BijoyClusterPlan {
  cluster: string;
  steps: KeyHintStep[];
}

export function decomposeBijoyWord(word: string): BijoyClusterPlan[] {
  const clusters = splitGraphemes(normalizeText(word), "bn");
  return clusters.map((cluster) => ({
    cluster,
    steps: decomposeBijoyCluster(cluster),
  }));
}

function eventMatchesStep(ev: BijoyKeyEvent, target: KeyHintStep): boolean {
  const code = keyEventToCode(ev.key);
  if (!code) return false;
  return code === target.code && ev.shiftKey === target.shift;
}

function keyEventToCode(key: string): string | null {
  if (/^[a-zA-Z]$/.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  switch (key) {
    case "\\":
    case "|":
      return "Backslash";
    case ",":
    case "<":
      return "Comma";
    case ".":
    case ">":
      return "Period";
    case "/":
    case "?":
      return "Slash";
    case ";":
    case ":":
      return "Semicolon";
    case "-":
    case "_":
      return "Minus";
    default:
      return null;
  }
}

function matchClusterEventsPrefix(
  cluster: string,
  expectedSteps: KeyHintStep[],
  events: BijoyKeyEvent[],
  startIdx: number
): { matchedCount: number; completed: boolean; diverged: boolean } {
  const rem = events.slice(startIdx);
  if (rem.length === 0) {
    return { matchedCount: 0, completed: expectedSteps.length === 0, diverged: false };
  }

  // Handle alternative Shift+F+f equivalence for independent 'আ'
  if (normalizeText(cluster) === "আ" && rem[0] && eventMatchesStep(rem[0], step("KeyF", "Shift+F", "অ", true))) {
    if (rem.length === 1) return { matchedCount: 1, completed: false, diverged: false };
    if (eventMatchesStep(rem[1], step("KeyF", "F", "আ"))) {
      return { matchedCount: 2, completed: true, diverged: false };
    }
    return { matchedCount: 0, completed: false, diverged: true };
  }

  // Expand Z -> [G, V] or Shift+Z -> [G, W] only if user typed explicit link G
  let eIdx = 0;
  let sIdx = 0;
  while (sIdx < expectedSteps.length && eIdx < rem.length) {
    const exp = expectedSteps[sIdx];
    const ev = rem[eIdx];
    if (eventMatchesStep(ev, exp)) {
      eIdx++;
      sIdx++;
      continue;
    }

    // Alternate Bijoy Phala expansion: KeyZ -> [KeyG, KeyV], Shift+KeyZ -> [KeyG, KeyW]
    if (
      (exp.code === "KeyZ" && !exp.shift && eventMatchesStep(ev, HASANTA_STEP)) ||
      (exp.code === "KeyZ" && exp.shift && eventMatchesStep(ev, HASANTA_STEP))
    ) {
      const phalaSecond = exp.shift ? CONSONANT_STEPS["য"] : CONSONANT_STEPS["র"];
      if (eIdx + 1 >= rem.length) {
        return { matchedCount: eIdx + 1, completed: false, diverged: false };
      }
      if (eventMatchesStep(rem[eIdx + 1], phalaSecond)) {
        eIdx += 2;
        sIdx++;
        continue;
      }
      return { matchedCount: 0, completed: false, diverged: true };
    }

    return { matchedCount: 0, completed: false, diverged: true };
  }

  return {
    matchedCount: eIdx,
    completed: sIdx === expectedSteps.length,
    diverged: false,
  };
}

/**
 * Resolves the exact next physical key + active cluster step strip for Bijoy mode
 * (using exact `bijoyEvents` when typing via built-in Bijoy, or Unicode grapheme
 * prefix decomposition fallback when using external Bijoy/Unicode IMEs).
 */
export function resolveBijoyDeckHint(params: {
  targetWord: string;
  currentTyped: string;
  bijoyEvents?: BijoyKeyEvent[];
  detectedPipeline?: InputPipelineSource;
}): DeckHintState {
  const { targetWord, currentTyped, bijoyEvents, detectedPipeline } = params;
  if (!targetWord) {
    return { next: null, clusterLabel: "", clusterSteps: [], activeStepIndex: 0, isTypo: false };
  }

  const plans = decomposeBijoyWord(targetWord);

  // Built-in Bijoy path: align directly on physical keystroke buffer
  if (
    detectedPipeline !== "external-unicode" &&
    detectedPipeline !== "external-bijoy-classic" &&
    Array.isArray(bijoyEvents)
  ) {
    let evOffset = 0;
    for (let cIdx = 0; cIdx < plans.length; cIdx++) {
      const { cluster, steps } = plans[cIdx];
      const match = matchClusterEventsPrefix(cluster, steps, bijoyEvents, evOffset);

      if (match.diverged) {
        return {
          next: BACKSPACE_STEP,
          clusterLabel: cluster,
          clusterSteps: steps,
          activeStepIndex: Math.min(steps.length - 1, match.matchedCount),
          isTypo: true,
        };
      }

      if (!match.completed) {
        // Compute active step index safely when Shift+F+f alias is in progress
        const stepIdx = Math.min(steps.length - 1, match.matchedCount);
        return {
          next: steps[stepIdx] ?? null,
          clusterLabel: cluster,
          clusterSteps: steps,
          activeStepIndex: stepIdx,
          isTypo: false,
        };
      }

      evOffset += match.matchedCount;
    }

    if (evOffset < bijoyEvents.length) {
      return {
        next: BACKSPACE_STEP,
        clusterLabel: targetWord,
        clusterSteps: [],
        activeStepIndex: 0,
        isTypo: true,
      };
    }

    return {
      next: SPACE_STEP,
      clusterLabel: "Space",
      clusterSteps: [SPACE_STEP],
      activeStepIndex: 0,
      isTypo: false,
    };
  }

  // Fallback for External Unicode / Bijoy Classic ANSI
  const targetG = splitGraphemes(normalizeText(targetWord), "bn");
  const typedG = splitGraphemes(normalizeText(currentTyped), "bn");

  for (let i = 0; i < targetG.length; i++) {
    const tCluster = targetG[i];
    const uCluster = typedG[i];
    const steps = plans[i]?.steps ?? [];

    if (uCluster === undefined) {
      return {
        next: steps[0] ?? null,
        clusterLabel: tCluster,
        clusterSteps: steps,
        activeStepIndex: 0,
        isTypo: false,
      };
    }

    if (uCluster === tCluster) continue;

    // Partial Unicode cluster typed so far (e.g. "ব" towards "বা")
    const typedSteps = decomposeBijoyCluster(uCluster);
    let prefixLen = 0;
    while (
      prefixLen < typedSteps.length &&
      prefixLen < steps.length &&
      typedSteps[prefixLen].code === steps[prefixLen].code &&
      typedSteps[prefixLen].shift === steps[prefixLen].shift
    ) {
      prefixLen++;
    }

    if (prefixLen === typedSteps.length && prefixLen < steps.length) {
      return {
        next: steps[prefixLen],
        clusterLabel: tCluster,
        clusterSteps: steps,
        activeStepIndex: prefixLen,
        isTypo: false,
      };
    }

    return {
      next: BACKSPACE_STEP,
      clusterLabel: tCluster,
      clusterSteps: steps,
      activeStepIndex: 0,
      isTypo: true,
    };
  }

  if (typedG.length > targetG.length) {
    return {
      next: BACKSPACE_STEP,
      clusterLabel: targetWord,
      clusterSteps: [],
      activeStepIndex: 0,
      isTypo: true,
    };
  }

  return {
    next: SPACE_STEP,
    clusterLabel: "Space",
    clusterSteps: [SPACE_STEP],
    activeStepIndex: 0,
    isTypo: false,
  };
}

// ---------- Avro Phonetic Key Sequence Resolver ----------

const AVRO_VOWEL_IND: Record<string, string> = {
  অ: "o",
  আ: "a",
  ই: "i",
  ঈ: "I",
  উ: "u",
  ঊ: "U",
  ঋ: "rri",
  এ: "e",
  ঐ: "OI",
  ও: "O",
  ঔ: "OU",
};

const AVRO_VOWEL_KAR: Record<string, string> = {
  "া": "a",
  "ি": "i",
  "ী": "I",
  "ু": "u",
  "ূ": "U",
  "ৃ": "rri",
  "ে": "e",
  "ৈ": "OI",
  "ো": "O",
  "ৌ": "OU",
};

const AVRO_CONSONANT_ROMAN: Record<string, string> = {
  ক: "k",
  খ: "kh",
  গ: "g",
  ঘ: "gh",
  ঙ: "Ng",
  চ: "c",
  ছ: "ch",
  জ: "j",
  ঝ: "jh",
  ঞ: "NG",
  ট: "T",
  ঠ: "Th",
  ড: "D",
  ঢ: "Dh",
  ণ: "N",
  ত: "t",
  থ: "th",
  দ: "d",
  ধ: "dh",
  ন: "n",
  প: "p",
  ফ: "ph",
  ব: "b",
  ভ: "bh",
  ম: "m",
  য: "z",
  র: "r",
  ল: "l",
  শ: "sh",
  ষ: "Sh",
  স: "s",
  হ: "h",
  "ড\u09BC": "R",
  "ঢ\u09BC": "Rh",
  "য\u09BC": "Y",
};

const AVRO_SIGN_ROMAN: Record<string, string> = {
  "ং": "ng",
  "ঃ": ":",
  "ঁ": "^",
  "ৎ": "t``",
  "।": ".",
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

export function romanCharToStep(ch: string): KeyHintStep {
  if (/^[a-zA-Z]$/.test(ch)) {
    const isUpper = ch !== ch.toLowerCase();
    return step(`Key${ch.toUpperCase()}`, isUpper ? `Shift+${ch}` : ch.toUpperCase(), ch, isUpper);
  }
  if (/^[0-9]$/.test(ch)) {
    return step(`Digit${ch}`, ch, ch);
  }
  switch (ch) {
    case ":":
      return step("Semicolon", "Shift+;", ":", true);
    case "^":
      return step("Digit6", "Shift+6", "^", true);
    case "`":
      return step("Backquote", "`", "`");
    case ".":
      return step("Period", ".", ".");
    case ",":
      return step("Comma", ",", ",");
    case ";":
      return step("Semicolon", ";", ";");
    case "/":
      return step("Slash", "/", "/");
    case "'":
      return step("Quote", "'", "'");
    case "-":
      return step("Minus", "-", "-");
    default:
      return step("Period", ch, ch);
  }
}

export function clusterToAvroRoman(cluster: string): string {
  const norm = normalizeText(cluster);
  if (norm === "ক্ষ") return "kkh";
  if (norm === "জ্ঞ") return "gg";

  const units = tokenizeClusterUnits(norm.replace(/\u09C7\u09BE/g, "ো").replace(/\u09C7\u09D7/g, "ৌ"));
  if (units.length === 0) return "";

  if (units[0] in AVRO_VOWEL_IND) {
    let r = AVRO_VOWEL_IND[units[0]];
    for (let i = 1; i < units.length; i++) {
      r += AVRO_SIGN_ROMAN[units[i]] ?? "";
    }
    return r;
  }

  if (units.length === 1 && units[0] in AVRO_SIGN_ROMAN) {
    return AVRO_SIGN_ROMAN[units[0]];
  }

  // Recombine original NFC split vowels for kar lookup
  const karRecombined = normalizeText(cluster);
  const clusterUnits = (() => {
    const arr: string[] = [];
    const chars = Array.from(karRecombined);
    for (let i = 0; i < chars.length; i++) {
      if (i + 1 < chars.length && chars[i + 1] === "\u09BC") {
        arr.push(chars[i] + "\u09BC");
        i++;
      } else {
        arr.push(chars[i]);
      }
    }
    return arr;
  })();

  let out = "";
  let hasKar = false;
  let lastWasConsonant = false;

  for (let i = 0; i < clusterUnits.length; i++) {
    const u = clusterUnits[i];
    if (u === "\u09CD") {
      lastWasConsonant = true;
      continue;
    }
    if (lastWasConsonant && u === "ব") {
      out += "w";
      lastWasConsonant = false;
      continue;
    }
    if (lastWasConsonant && u === "য") {
      out += "Z";
      lastWasConsonant = false;
      continue;
    }
    if (u in AVRO_CONSONANT_ROMAN) {
      out += AVRO_CONSONANT_ROMAN[u];
      lastWasConsonant = false;
      continue;
    }
    if (u in AVRO_VOWEL_KAR) {
      out += AVRO_VOWEL_KAR[u];
      hasKar = true;
      lastWasConsonant = false;
      continue;
    }
    if (u in AVRO_SIGN_ROMAN) {
      out += AVRO_SIGN_ROMAN[u];
      lastWasConsonant = false;
    }
  }

  // Trailing inherent 'o' only helps visually on single un-kared base? No: transliterateAvro("somoy") === "সময়",
  // while consonant without vowel ("s" -> "স") needs no 'o' in Avro UNLESS followed by another consonant!
  // Keeping consonant-only when un-kared unless needed keeps hints minimal and accurate.
  void hasKar;
  return out;
}

export function resolveAvroDeckHint(params: {
  targetWord: string;
  romanBuffer: string;
  currentTyped: string;
}): DeckHintState {
  const { targetWord, romanBuffer, currentTyped } = params;
  if (!targetWord) {
    return { next: null, clusterLabel: "", clusterSteps: [], activeStepIndex: 0, isTypo: false };
  }

  const targetG = splitGraphemes(normalizeText(targetWord), "bn");
  const typedG = splitGraphemes(normalizeText(currentTyped), "bn");

  // Count matched completed graphemes from left
  let matchedIdx = 0;
  while (matchedIdx < targetG.length && matchedIdx < typedG.length) {
    if (typedG[matchedIdx] !== targetG[matchedIdx]) break;
    matchedIdx++;
  }

  // Handle trailing extra characters in romanBuffer beyond full target
  if (matchedIdx >= targetG.length) {
    if (typedG.length > targetG.length || transliterateAvro(romanBuffer) !== normalizeText(targetWord)) {
      return {
        next: BACKSPACE_STEP,
        clusterLabel: targetWord,
        clusterSteps: [],
        activeStepIndex: 0,
        isTypo: true,
      };
    }
    return {
      next: SPACE_STEP,
      clusterLabel: "Space",
      clusterSteps: [SPACE_STEP],
      activeStepIndex: 0,
      isTypo: false,
    };
  }

  // Isolate Roman suffix belonging to the active partial cluster
  let romanSplit = 0;
  const expectedDone = targetG.slice(0, matchedIdx).join("");
  if (matchedIdx > 0) {
    for (let cut = 1; cut <= romanBuffer.length; cut++) {
      if (transliterateAvro(romanBuffer.slice(0, cut)) === expectedDone) {
        romanSplit = cut;
      }
    }
  }

  const partialRoman = romanBuffer.slice(romanSplit);
  const activeCluster = targetG[matchedIdx];
  let expectedRoman = clusterToAvroRoman(activeCluster);

  // If next grapheme in target also starts with consonant (like "স" before "ম" in "সময়"),
  // append 'o' when needed so Avro doesn't auto-join "সম" into "স্ম"
  if (matchedIdx + 1 < targetG.length) {
    const nextUnits = tokenizeClusterUnits(targetG[matchedIdx + 1]);
    const curUnits = tokenizeClusterUnits(activeCluster);
    const endsBareConsonant =
      curUnits.length >= 1 &&
      curUnits[curUnits.length - 1] in AVRO_CONSONANT_ROMAN &&
      !curUnits.some((u) => u in POST_KAR_STEPS || u in PRE_KAR_STEPS);
    const nextStartsConsonant = nextUnits.length >= 1 && nextUnits[0] in AVRO_CONSONANT_ROMAN;
    if (endsBareConsonant && nextStartsConsonant && expectedRoman !== "ng") {
      expectedRoman += "o";
    }
  }

  const clusterSteps = Array.from(expectedRoman).map(romanCharToStep);

  // Align partialRoman against expectedRoman (case-exact when possible, forgiving on inherent 'o')
  if (expectedRoman.startsWith(partialRoman)) {
    const activeIdx = Math.min(clusterSteps.length - 1, partialRoman.length);
    return {
      next: clusterSteps[activeIdx] ?? null,
      clusterLabel: activeCluster,
      clusterSteps,
      activeStepIndex: activeIdx,
      isTypo: false,
    };
  }

  // Case where transliterated partial cluster IS still a structural prefix of activeCluster (e.g. User typed "k" towards "kkh")
  const partialBangla = typedG[matchedIdx] ?? "";
  if (partialBangla && activeCluster.startsWith(partialBangla)) {
    const nextIdx = Math.min(clusterSteps.length - 1, partialRoman.length);
    return {
      next: clusterSteps[nextIdx] ?? null,
      clusterLabel: activeCluster,
      clusterSteps,
      activeStepIndex: nextIdx,
      isTypo: false,
    };
  }

  return {
    next: BACKSPACE_STEP,
    clusterLabel: activeCluster,
    clusterSteps,
    activeStepIndex: 0,
    isTypo: true,
  };
}
