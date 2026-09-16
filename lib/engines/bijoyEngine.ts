/**
 * Bijoy Bayanno Layout Engine
 *
 * Bijoy is a direct key -> glyph mapping (no phonetic buffer): every key
 * (optionally with Shift) produces one fixed Bangla Unicode output. This is
 * a straight lookup, unlike Avro's buffered transliteration.
 *
 * ONE COMPLICATION: the classical Bijoy layout is a legacy ASCII-glyph
 * layout where the "ি" (i-kar) key is pressed *before* the consonant key
 * it visually attaches to (a holdover from the pre-Unicode font's visual
 * rendering order). In Unicode, "ি" must appear *after* its base consonant
 * in logical/storage order. So this engine buffers a pending pre-base vowel
 * sign and reorders it after the next consonant is typed.
 *
 * NOTE ON ACCURACY: this table implements the standard/common Bijoy Bayanno
 * key assignments used by most Bijoy-compatible Unicode layouts. Some rarely
 * used punctuation/symbol keys may differ from a specific vendor's exact
 * layout — verify against an authoritative Bijoy reference before treating
 * this as a certified drop-in replacement for real Bijoy software.
 */

export interface BijoyKeyEvent {
  key: string;
  shiftKey: boolean;
}

// Keys whose glyph must be reordered to *after* the next base consonant
// (the legacy "pre-base vowel sign" behavior).
const PRE_BASE_KEYS = new Set(["f"]); // f -> ি (i-kar), typed before its consonant

const UNSHIFTED: Record<string, string> = {
  "`": "‍", // ZWJ (used for some conjunct forms)
  "1": "১",
  "2": "২",
  "3": "৩",
  "4": "৪",
  "5": "৫",
  "6": "৬",
  "7": "৭",
  "8": "৮",
  "9": "৯",
  "0": "০",
  "-": "-",
  "=": "=",
  q: "ঙ",
  w: "ও",
  e: "ে",
  r: "র",
  t: "ত",
  y: "য",
  u: "ু",
  i: "ি",
  o: "ো",
  p: "প",
  "[": "্র", // r-fala
  "]": "্য", // y-fala
  a: "া",
  s: "স",
  d: "দ",
  g: "গ",
  h: "হ",
  j: "জ",
  k: "ক",
  l: "ল",
  ";": ";",
  "'": "'",
  z: "য়",
  x: "ং",
  c: "চ",
  v: "ভ",
  b: "ব",
  n: "ন",
  m: "ম",
  ",": ",",
  ".": ".",
  "/": "।",
  f: "ি", // pre-base i-kar (reordered)
  " ": " ",
};

const SHIFTED: Record<string, string> = {
  "~": "‍",
  "!": "!",
  "@": "‌", // ZWNJ
  "#": "#",
  $: "৳",
  "%": "%",
  "^": "ঁ", // chandrabindu
  "&": "&",
  "*": "*",
  "(": "(",
  ")": ")",
  _: "্",
  "+": "ঃ", // visarga
  Q: "ঊ",
  W: "ঐ",
  E: "ৈ",
  R: "ঋ",
  T: "থ",
  Y: "ঌ",
  U: "ূ",
  I: "ী",
  O: "ৌ",
  P: "ফ",
  "{": "্র",
  "}": "্য",
  A: "আ",
  S: "ষ",
  D: "ধ",
  F: "ঈ",
  G: "ঘ",
  H: "ঢ",
  J: "ঝ",
  K: "খ",
  L: "ঋ",
  ":": ":",
  '"': '"',
  Z: "য়",
  X: "ঢ়",
  C: "ছ",
  V: "শ",
  B: "ণ",
  N: "ঞ",
  M: "ঙ",
  "<": "ৎ",
  ">": "ড়",
  "?": "?",
};

const CONSONANT_GLYPHS = new Set([
  "ক","খ","গ","ঘ","ঙ","চ","ছ","জ","ঝ","ঞ","ট","ঠ","ড","ঢ","ণ",
  "ত","থ","দ","ধ","ন","প","ফ","ব","ভ","ম","য","র","ল","শ","ষ","স","হ",
  "ড়","ঢ়","য়",
]);

export function mapBijoyKey(event: BijoyKeyEvent): string | null {
  const table = event.shiftKey ? SHIFTED : UNSHIFTED;
  const glyph = table[event.key];
  return glyph ?? null;
}

export function isBijoyPreBaseKey(event: BijoyKeyEvent): boolean {
  return !event.shiftKey && PRE_BASE_KEYS.has(event.key);
}

/**
 * Applies one Bijoy keystroke to an existing Bangla output string, handling
 * the pre-base vowel sign reorder. `pendingPreBase` carries a glyph that was
 * typed but not yet placed (waiting for the next consonant).
 */
export function applyBijoyKey(
  output: string,
  pendingPreBase: string | null,
  event: BijoyKeyEvent
): { output: string; pendingPreBase: string | null } {
  if (event.key === "Backspace") {
    if (pendingPreBase) {
      return { output, pendingPreBase: null };
    }
    return { output: output.slice(0, -1), pendingPreBase: null };
  }

  if (isBijoyPreBaseKey(event)) {
    // Flush any previously pending pre-base glyph untouched, then hold this one.
    const flushed = pendingPreBase ? output + pendingPreBase : output;
    return { output: flushed, pendingPreBase: mapBijoyKey(event) };
  }

  const glyph = mapBijoyKey(event);
  if (glyph === null) {
    return { output, pendingPreBase };
  }

  if (pendingPreBase) {
    if (CONSONANT_GLYPHS.has(glyph)) {
      // consonant + pending i-kar -> consonant then i-kar (reordered)
      return { output: output + glyph + pendingPreBase, pendingPreBase: null };
    }
    // pending glyph wasn't followed by a consonant: flush it as-is first
    return { output: output + pendingPreBase + glyph, pendingPreBase: null };
  }

  return { output: output + glyph, pendingPreBase: null };
}
