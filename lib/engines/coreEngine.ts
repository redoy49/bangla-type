/**
 * Core Typing Engine
 *
 * Language-independent test state machine. Knows nothing about Avro/Bijoy
 * transliteration or English key mapping — it only deals in already-resolved
 * grapheme arrays (target text vs typed text) and produces stats. This keeps
 * UI, input-mode logic, and scoring cleanly separated (see /engines split in
 * the project README).
 */

import { calculateAccuracy, calculateErrorRate } from "@/lib/utils/accuracy";
import { calculateCPM, calculateRawWPM, calculateWPM } from "@/lib/utils/wpm";
import {
  compareGraphemes,
  normalizeText,
  splitGraphemes,
  type ComparedChar,
} from "@/lib/engines/graphemeEngine";

export type TestStatus = "idle" | "running" | "finished";
export type TestMode = "time" | "words" | "practice" | "custom";

export interface TestConfig {
  mode: TestMode;
  /** Seconds, only meaningful when mode === "time". */
  duration?: 15 | 30 | 60 | number;
  /** Word count, only meaningful when mode === "words". */
  wordCount?: 10 | 25 | 50 | 100;
}

export interface LiveStats {
  wpm: number;
  rawWpm: number;
  cpm: number;
  accuracy: number;
  errorRate: number;
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  backspaces: number;
  elapsedMs: number;
}

export interface FinalResult extends LiveStats {
  consistency: number;
  wpmSamples: number[];
  rawWpmSamples: number[];
  errorSamples: number[];
  mistakeMap: Record<string, number>;
}

const emptyStats: LiveStats = {
  wpm: 0,
  rawWpm: 0,
  cpm: 0,
  accuracy: 100,
  errorRate: 0,
  correctChars: 0,
  incorrectChars: 0,
  extraChars: 0,
  missedChars: 0,
  backspaces: 0,
  elapsedMs: 0,
};

/**
 * Pure function: given the target grapheme list, everything the user has
 * typed so far (as grapheme list), and timing, produce live stats. Called
 * from a rAF loop / on-commit rather than on every single keystroke render
 * to avoid re-render thrash (see hooks/useTypingTest.ts).
 */
export function computeLiveStats(
  targetGraphemes: string[],
  typedGraphemes: string[],
  startTime: number | null,
  now: number,
  backspaceCount: number
): LiveStats {
  if (startTime === null) return { ...emptyStats, backspaces: backspaceCount };

  const compared = compareGraphemes(targetGraphemes, typedGraphemes);
  let correct = 0;
  let incorrect = 0;
  let extra = 0;

  for (const c of compared) {
    if (c.state === "correct") correct++;
    else if (c.state === "incorrect") incorrect++;
    else if (c.state === "extra") extra++;
  }

  const missed = Math.max(0, targetGraphemes.length - typedGraphemes.length);
  const totalTyped = typedGraphemes.length;
  const elapsedMs = Math.max(0, now - startTime);

  return {
    wpm: calculateWPM(correct, elapsedMs),
    rawWpm: calculateRawWPM(totalTyped, elapsedMs),
    cpm: calculateCPM(correct, elapsedMs),
    accuracy: calculateAccuracy(correct, totalTyped),
    errorRate: calculateErrorRate(incorrect, totalTyped),
    correctChars: correct,
    incorrectChars: incorrect,
    extraChars: extra,
    missedChars: missed,
    backspaces: backspaceCount,
    elapsedMs,
  };
}

export interface WordStatsInput {
  targetWords: string[];
  typedWords: string[];
  currentTyped: string;
  locale: "bn" | "en";
  startTime: number | null;
  now: number;
  backspaceCount: number;
  totalKeystrokes?: number;
  mistakeKeystrokes?: number;
}

/**
 * Counts fair WPM typing units for a grapheme cluster:
 * - English: 1 unit per character
 * - Bangla: normalized Unicode code points (excluding ZWJ/ZWNJ), which aligns
 *   closely with physical Bijoy/Avro keystrokes (e.g. "বাংলা" = 5 units, "শক্তি" = 5 units).
 */
export function countTypingUnits(grapheme: string, locale: "bn" | "en"): number {
  if (locale === "en") return grapheme.length || 1;
  const cleaned = normalizeText(grapheme).replace(/[\u200C\u200D]/g, "");
  return Math.max(1, Array.from(cleaned).length);
}

/**
 * Word-aligned WPM, Raw WPM, CPM, and Accuracy calculator (Monkeytype-style):
 * - Compares each word `typedWords[i]` against `targetWords[i]` independently
 *   so missing or extra characters in an earlier word do not misalign later words.
 * - Counts spaces between correctly completed words toward Net WPM.
 * - Uses true keystroke mistakes (when provided) so backspaced typos count against Accuracy.
 */
export function computeWordAlignedStats(input: WordStatsInput): LiveStats {
  const {
    targetWords,
    typedWords,
    currentTyped,
    locale,
    startTime,
    now,
    backspaceCount,
    totalKeystrokes,
    mistakeKeystrokes,
  } = input;

  if (startTime === null) return { ...emptyStats, backspaces: backspaceCount };

  const allTyped =
    currentTyped.length > 0 && typedWords.length < targetWords.length
      ? [...typedWords, currentTyped]
      : [...typedWords];

  let correct = 0;
  let incorrect = 0;
  let extra = 0;
  let missed = 0;
  let correctUnits = 0;
  let rawUnits = 0;

  const limit = Math.min(allTyped.length, targetWords.length);
  for (let w = 0; w < limit; w++) {
    const targetWord = targetWords[w] ?? "";
    const typedWord = allTyped[w] ?? "";
    const isCompletedWord = w < allTyped.length - 1;

    const tG = splitGraphemes(targetWord, locale);
    const uG = splitGraphemes(typedWord, locale);
    const compared = compareGraphemes(tG, uG);

    for (const c of compared) {
      const units = countTypingUnits(c.char, locale);
      if (c.state === "correct") {
        correct++;
        correctUnits += units;
        rawUnits += units;
      } else if (c.state === "incorrect") {
        incorrect++;
        rawUnits += units;
      } else if (c.state === "extra") {
        extra++;
        rawUnits += units;
      } else if (c.state === "pending" && isCompletedWord) {
        missed++;
      }
    }

    // Include space separator after completed words
    if (isCompletedWord) {
      rawUnits += 1;
      if (normalizeText(typedWord) === normalizeText(targetWord)) {
        correctUnits += 1;
      }
    }
  }

  const elapsedMs = Math.max(0, now - startTime);
  const totalEvaluatedChars = correct + incorrect + extra;
  const accuracy =
    typeof totalKeystrokes === "number" &&
    typeof mistakeKeystrokes === "number" &&
    totalKeystrokes > 0
      ? calculateAccuracy(Math.max(0, totalKeystrokes - mistakeKeystrokes), totalKeystrokes)
      : calculateAccuracy(correct, totalEvaluatedChars);

  return {
    wpm: calculateWPM(correctUnits, elapsedMs),
    rawWpm: calculateRawWPM(rawUnits, elapsedMs),
    cpm: calculateCPM(correctUnits, elapsedMs),
    accuracy,
    errorRate: calculateErrorRate(incorrect + extra, totalEvaluatedChars),
    correctChars: correct,
    incorrectChars: incorrect,
    extraChars: extra,
    missedChars: missed,
    backspaces: backspaceCount,
    elapsedMs,
  };
}

export function getComparedChars(
  targetGraphemes: string[],
  typedGraphemes: string[]
): ComparedChar[] {
  return compareGraphemes(targetGraphemes, typedGraphemes);
}

/** Decides whether a time-based test has expired. */
export function isTimeExpired(startTime: number | null, now: number, durationSec: number): boolean {
  if (startTime === null) return false;
  return now - startTime >= durationSec * 1000;
}

/** Decides whether a word-based test is complete (typed through the last word). */
export function isWordCountReached(typedWordCount: number, targetWordCount: number): boolean {
  return typedWordCount >= targetWordCount;
}
