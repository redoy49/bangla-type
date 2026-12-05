/**
 * Grapheme Comparison Engine
 *
 * Bangla text cannot be compared or indexed as JS UTF-16 code units or even
 * as Unicode code points — a single visual character (grapheme cluster) like
 * "ক্ষ" (ক + ্ + ষ) or "কি" (ক + ি) is made of multiple code points that must
 * be treated as one unit for caret placement, highlighting, and correctness
 * checks. Splitting naively (`str.split('')` or `[...str]`) breaks these
 * clusters apart and produces false mismatches.
 *
 * This engine is the single place that is allowed to reason about character
 * boundaries. Nothing else in the app should index into a Bangla string
 * directly.
 */

export type CharState = "pending" | "correct" | "incorrect" | "extra" | "partial";

export interface ComparedChar {
  /** The grapheme cluster itself (target char, or typed char if extra). */
  char: string;
  state: CharState;
}

const segmenterCache = new Map<string, Intl.Segmenter>();

function getSegmenter(locale: string): Intl.Segmenter {
  let seg = segmenterCache.get(locale);
  if (!seg) {
    seg = new Intl.Segmenter(locale, { granularity: "grapheme" });
    segmenterCache.set(locale, seg);
  }
  return seg;
}

/**
 * Normalizes text to NFC before segmentation. Bangla input can arrive as
 * decomposed sequences depending on the source keyboard/IME; NFC guarantees
 * a single canonical form so identical-looking text always compares equal.
 */
export function normalizeText(text: string): string {
  return text.normalize("NFC");
}

/**
 * Splits a string into an array of grapheme clusters ("visual characters").
 * Falls back to a manual combining-mark-aware splitter if Intl.Segmenter is
 * unavailable (very old environments) so the app never hard-crashes.
 */
export function splitGraphemes(text: string, locale = "bn"): string[] {
  const normalized = normalizeText(text);

  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = getSegmenter(locale);
    return Array.from(segmenter.segment(normalized), (s) => s.segment);
  }

  return fallbackSplit(normalized);
}

/**
 * Bangla combining marks (kars, hasanta, nukta, chandrabindu, vowel signs)
 * that should attach to the preceding base character. Used only by the
 * fallback splitter when Intl.Segmenter is not available.
 */
const COMBINING_MARK = /[ঁ-ঃ়া-্ৗৢৣ]/;

function fallbackSplit(text: string): string[] {
  const clusters: string[] = [];
  for (const ch of text) {
    if (clusters.length > 0 && COMBINING_MARK.test(ch)) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
}

/**
 * Expands canonical two-part split vowels (ো -> ে + া, ৌ -> ে + ৗ) and keeps
 * nukta bases (ড়, ঢ়, য়) atomic for structural prefix checks.
 */
function toClusterUnits(cluster: string): string[] {
  const norm = normalizeText(cluster)
    .replace(/\u09CB/g, "\u09C7\u09BE")
    .replace(/\u09CC/g, "\u09C7\u09D7");
  const chars = Array.from(norm);
  const units: string[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === "\u200D" || chars[i] === "\u200C") continue;
    if (i + 1 < chars.length && chars[i + 1] === "\u09BC") {
      units.push(chars[i] + "\u09BC");
      i++;
    } else {
      units.push(chars[i]);
    }
  }
  return units;
}

const PRE_BASE_KARS = new Set(["ি", "ে", "ৈ"]);

function startsWithUnits(full: string[], prefix: string[]): boolean {
  if (prefix.length > full.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (full[i] !== prefix[i]) return false;
  }
  return true;
}

/**
 * Checks whether an in-progress `typedCluster` is a valid partial step toward
 * `targetCluster` (e.g. "ব" -> "বা", "কে" -> "কো", "ক"/"ক্ত"/"কি" -> "ক্তি", "ম" -> "র্ম").
 * Rejects divergent letters or skipped base consonants (e.g. "া" on "বা").
 */
export function isValidClusterPrefix(targetCluster: string, typedCluster: string): boolean {
  if (!typedCluster) return true;
  if (!targetCluster) return false;

  const targetUnits = toClusterUnits(targetCluster);
  const typedUnits = toClusterUnits(typedCluster);
  if (typedUnits.length > targetUnits.length) return false;

  // 1. Direct structural prefix (e.g. "ব"->"বা", "কে"->"কো", "ক"/"ক্"/"ক্ত"->"ক্তি")
  if (startsWithUnits(targetUnits, typedUnits)) return true;

  // 2. Bijoy early pre-base kar (e.g. "কি" towards "ক্তি", "বে" towards "ব্যো")
  const typedLast = typedUnits[typedUnits.length - 1];
  if (PRE_BASE_KARS.has(typedLast)) {
    const targetStripped = targetUnits.filter((u) => u !== typedLast);
    if (targetStripped.length < targetUnits.length) {
      const typedStripped = typedUnits.slice(0, -1);
      if (startsWithUnits(targetStripped, typedStripped)) return true;
    }
  }

  // 3. Bijoy post-consonant Reph (র্ typed after base, e.g. "ম" towards "র্ম", "কি" towards "র্ক"?)
  if (targetUnits.length >= 3 && targetUnits[0] === "র" && targetUnits[1] === "\u09CD") {
    const withoutReph = targetUnits.slice(2);
    if (startsWithUnits(withoutReph, typedUnits)) return true;
    if (PRE_BASE_KARS.has(typedLast)) {
      const targetStripped = withoutReph.filter((u) => u !== typedLast);
      if (targetStripped.length < withoutReph.length && startsWithUnits(targetStripped, typedUnits.slice(0, -1))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Compares typed graphemes against target graphemes, grapheme-by-grapheme.
 *
 * - correct / incorrect: typed[i] vs target[i] for overlapping range
 * - partial: active last typed grapheme is still building a valid target kar/conjunct
 * - extra: typed longer than target (characters typed past the end)
 * - pending: target characters not yet reached
 */
export function compareGraphemes(
  targetGraphemes: string[],
  typedGraphemes: string[],
  allowActivePartial = false
): ComparedChar[] {
  const result: ComparedChar[] = [];
  const len = Math.max(targetGraphemes.length, typedGraphemes.length);
  const activeIdx = typedGraphemes.length - 1;

  for (let i = 0; i < len; i++) {
    const target = targetGraphemes[i];
    const typed = typedGraphemes[i];

    if (target === undefined) {
      result.push({ char: typed, state: "extra" });
    } else if (typed === undefined) {
      result.push({ char: target, state: "pending" });
    } else if (typed === target) {
      result.push({ char: target, state: "correct" });
    } else if (allowActivePartial && i === activeIdx && isValidClusterPrefix(target, typed)) {
      result.push({ char: target, state: "partial" });
    } else {
      result.push({ char: target, state: "incorrect" });
    }
  }

  return result;
}

/** Grapheme-safe length (visual character count), not UTF-16 code unit count. */
export function graphemeLength(text: string, locale = "bn"): number {
  return splitGraphemes(text, locale).length;
}

/** Removes the last visual grapheme cluster from a string safely. */
export function popLastGrapheme(text: string, locale = "bn"): string {
  if (!text) return "";
  const graphemes = splitGraphemes(text, locale);
  graphemes.pop();
  return graphemes.join("");
}
