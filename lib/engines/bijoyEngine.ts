/**
 * Bijoy Bayanno / UniBijoy Layout Engine
 *
 * Implements the standard Bijoy Bayanno physical QWERTY -> Bangla Unicode
 * mapping using a deterministic per-word keystroke buffer (analogous to
 * avroEngine.ts). Re-assembling from the keystroke buffer on every event
 * makes logical Backspace, multi-consonant conjuncts with pre-base kars
 * (ি, ে, ৈ), composed kars (ো, ৌ), g+kar independent vowels, and
 * post-consonant Reph (Shift+A) exact and bug-free.
 */

import { normalizeText, popLastGrapheme } from "@/lib/engines/graphemeEngine";

export interface BijoyKeyEvent {
  key: string;
  shiftKey: boolean;
}

const HASANTA = "\u09CD";
const REPH = "\u09B0\u09CD"; // র + ্

const UNSHIFTED: Record<string, string> = {
  "`": "\u2018", // ‘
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
  w: "য",
  e: "ড",
  r: "প",
  t: "ট",
  y: "চ",
  u: "জ",
  i: "হ",
  o: "গ",
  p: "ড়",
  "[": "[",
  "]": "]",
  "\\": "ৎ",
  a: "ৃ",
  s: "ু",
  d: "ি",
  f: "া",
  g: HASANTA,
  h: "ব",
  j: "ক",
  k: "ত",
  l: "দ",
  ";": ";",
  "'": "\u2019", // ’
  z: "\u09CD\u09B0", // ্র (ra-phala)
  x: "ও",
  c: "ে",
  v: "র",
  b: "ন",
  n: "স",
  m: "ম",
  ",": ",",
  ".": ".",
  "/": "/",
  " ": " ",
};

const SHIFTED: Record<string, string> = {
  "~": "\u201C", // “
  "!": "!",
  "@": "\u200C", // ZWNJ
  "#": "#",
  $: "৳",
  "%": "%",
  "^": "^",
  "&": "ঁ", // Shift+7 (chandrabindu)
  "*": "*",
  "(": "(",
  ")": ")",
  _: "\u2014", // —
  "+": "+",
  Q: "ং",
  W: "য়",
  E: "ঢ",
  R: "ফ",
  T: "ঠ",
  Y: "ছ",
  U: "ঝ",
  I: "ঞ",
  O: "ঘ",
  P: "ঢ়",
  "{": "{",
  "}": "}",
  "|": "ঃ", // Shift+\ (visarga)
  A: REPH, // র্ (reph, typed after consonant/cluster)
  S: "ূ",
  D: "ী",
  F: "অ",
  G: "।",
  H: "ভ",
  J: "খ",
  K: "থ",
  L: "ধ",
  ":": ":",
  '"': "\u201D", // ”
  Z: "\u09CD\u09AF", // ্য (ya-phala)
  X: "ৗ", // ৌ right-side length mark
  C: "ৈ",
  V: "ল",
  B: "ণ",
  N: "ষ",
  M: "শ",
  "<": "<",
  ">": ">",
  "?": "?",
};

// Keys typed before their base consonant/conjunct cluster in Bijoy layout
const PRE_BASE_KARS: Record<string, string> = {
  d: "ি",
  c: "ে",
  C: "ৈ",
};

// When preceded by the link key `g` (হসন্ত), vowel-sign keys produce full vowels
const LINK_VOWEL_MAP: Record<string, string> = {
  f: "আ",
  d: "ই",
  D: "ঈ",
  s: "উ",
  S: "ঊ",
  a: "ঋ",
  c: "এ",
  C: "ঐ",
  x: "ও",
  X: "ঔ",
};

const BASE_CONSONANTS = new Set([
  "ক", "খ", "গ", "ঘ", "ঙ",
  "চ", "ছ", "জ", "ঝ", "ঞ",
  "ট", "ঠ", "ড", "ঢ", "ণ",
  "ত", "থ", "দ", "ধ", "ন",
  "প", "ফ", "ব", "ভ", "ম",
  "য", "র", "ল", "শ", "ষ", "স", "হ",
  "ড়", "ঢ়", "য়",
  // NFC-decomposed forms of ড়, ঢ়, য়
  "ড\u09BC", "ঢ\u09BC", "য\u09BC",
]);

function resolveKeyChar(event: BijoyKeyEvent): string {
  if (event.shiftKey) {
    if (event.key.length === 1 && /[a-z]/.test(event.key)) {
      return event.key.toUpperCase();
    }
    return event.key;
  }
  if (event.key.length === 1 && /[A-Z]/.test(event.key)) {
    return event.key.toLowerCase();
  }
  return event.key;
}

export function mapBijoyKey(event: BijoyKeyEvent): string | null {
  const key = resolveKeyChar(event);
  const table = event.shiftKey ? SHIFTED : UNSHIFTED;
  return table[key] ?? null;
}

export function isBijoyPreBaseKey(event: BijoyKeyEvent): boolean {
  const key = resolveKeyChar(event);
  return key in PRE_BASE_KARS;
}

export interface BijoyAssemblyResult {
  output: string;
  pendingHint: string | null;
}

/**
 * Assembles a sequence of Bijoy key events into normalized Bangla Unicode text
 * plus an optional pending-glyph hint (for UI feedback while waiting on the
 * consonant after `ি`/`ে`/`ৈ` or the vowel after `g`).
 */
export function assembleBijoyKeystrokes(events: BijoyKeyEvent[]): BijoyAssemblyResult {
  let out = "";
  let pendingPreBase: string | null = null;
  const karState: { placedPreBase: string | null } = { placedPreBase: null };
  let pendingLink = false;
  let lastClusterStart = -1;
  let hasActiveCluster = false;

  for (const event of events) {
    const key = resolveKeyChar(event);

    // 1. Link key `g` (unshifted) pending resolution
    if (pendingLink) {
      pendingLink = false;

      if (key === "g" && !event.shiftKey) {
        // Double `g`: explicit non-joining hasanta (্‌)
        out += HASANTA + "\u200C";
        hasActiveCluster = false;
        continue;
      }

      if (key === "G" && event.shiftKey) {
        // g + Shift+G -> double dari (॥)
        out += "॥";
        hasActiveCluster = false;
        continue;
      }

      const fullVowel = LINK_VOWEL_MAP[key];
      if (fullVowel) {
        if (pendingPreBase) {
          out += pendingPreBase;
          pendingPreBase = null;
        }
        out += fullVowel;
        lastClusterStart = -1;
        hasActiveCluster = false;
        karState.placedPreBase = null;
        continue;
      }

      // Otherwise `g` acts as conjunct hasanta before the next consonant
      const nextGlyph = mapBijoyKey(event);
      if (nextGlyph && BASE_CONSONANTS.has(nextGlyph)) {
        out += HASANTA + nextGlyph;
        if (pendingPreBase) {
          out += pendingPreBase;
          karState.placedPreBase = pendingPreBase;
          pendingPreBase = null;
        }
        continue;
      }

      // Fallback: flush literal hasanta and process current key normally
      out += HASANTA;
      hasActiveCluster = false;
      karState.placedPreBase = null;
    }

    // 2. Unshifted `g` pressed: hold as pending link/hasanta
    if (key === "g" && !event.shiftKey) {
      // If a pre-base kar was placed on the previous consonant, lift it back
      // into pendingPreBase so it moves after the upcoming conjunct consonant.
      if (karState.placedPreBase && hasActiveCluster && out.endsWith(karState.placedPreBase)) {
        out = out.slice(0, -karState.placedPreBase.length);
        pendingPreBase = karState.placedPreBase;
        karState.placedPreBase = null;
      }
      pendingLink = true;
      continue;
    }

    // 3. Pre-base kar (`d` -> ি, `c` -> ে, `C` -> ৈ)
    if (key in PRE_BASE_KARS) {
      if (pendingPreBase) {
        out += pendingPreBase;
      }
      pendingPreBase = PRE_BASE_KARS[key];
      karState.placedPreBase = null;
      lastClusterStart = -1;
      hasActiveCluster = false;
      continue;
    }

    const glyph = mapBijoyKey(event);
    if (glyph === null) {
      continue;
    }

    // 4. Special case: `Shift+F` (অ) followed by `f` (া) -> আ
    if (key === "f" && !event.shiftKey && out.endsWith("অ")) {
      out = out.slice(0, -1) + "আ";
      hasActiveCluster = false;
      karState.placedPreBase = null;
      continue;
    }

    // 5. Reph (`Shift+A` -> র্) typed AFTER consonant/conjunct cluster
    if (glyph === REPH) {
      if (hasActiveCluster && lastClusterStart >= 0) {
        out = out.slice(0, lastClusterStart) + REPH + out.slice(lastClusterStart);
        lastClusterStart += REPH.length;
      } else {
        out += REPH;
      }
      continue;
    }

    // 6. Consonant arrival
    if (BASE_CONSONANTS.has(glyph)) {
      lastClusterStart = out.length;
      hasActiveCluster = true;
      out += glyph;
      if (pendingPreBase) {
        out += pendingPreBase;
        karState.placedPreBase = pendingPreBase;
        pendingPreBase = null;
      } else {
        karState.placedPreBase = null;
      }
      continue;
    }

    // 7. Phala (`্র` / `্য`) extends the active consonant cluster
    if (glyph === "\u09CD\u09B0" || glyph === "\u09CD\u09AF") {
      if (karState.placedPreBase && hasActiveCluster && out.endsWith(karState.placedPreBase)) {
        out = out.slice(0, -karState.placedPreBase.length) + glyph + karState.placedPreBase;
      } else {
        out += glyph;
      }
      continue;
    }

    // 8. Any other glyph (right-side kars া/ী/ু/ূ/ৃ/ৗ, modifiers ঁ/ং/ঃ, digits, punctuation)
    if (pendingPreBase) {
      out += pendingPreBase;
      pendingPreBase = null;
    }
    karState.placedPreBase = null;
    if (glyph === " " || /[.,।?!;:\-()০-৯]/.test(glyph)) {
      hasActiveCluster = false;
      lastClusterStart = -1;
    }
    out += glyph;
  }

  let pendingHint: string | null = null;
  if (pendingLink) {
    pendingHint = HASANTA;
  } else if (pendingPreBase) {
    pendingHint = pendingPreBase;
  }

  return {
    output: normalizeText(out),
    pendingHint,
  };
}

/**
 * Stateful single-key helper retained for compatibility with callers that
 * pass `(output, pendingPreBase, event)` directly.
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
    return { output: popLastGrapheme(output, "bn"), pendingPreBase: null };
  }

  if (isBijoyPreBaseKey(event)) {
    const flushed = pendingPreBase ? output + pendingPreBase : output;
    return { output: flushed, pendingPreBase: mapBijoyKey(event) };
  }

  const glyph = mapBijoyKey(event);
  if (glyph === null) {
    return { output, pendingPreBase };
  }

  if (pendingPreBase) {
    if (BASE_CONSONANTS.has(glyph)) {
      return {
        output: normalizeText(output + glyph + pendingPreBase),
        pendingPreBase: null,
      };
    }
    return {
      output: normalizeText(output + pendingPreBase + glyph),
      pendingPreBase: null,
    };
  }

  return { output: normalizeText(output + glyph), pendingPreBase: null };
}
