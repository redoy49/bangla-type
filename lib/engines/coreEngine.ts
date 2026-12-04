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
import { compareGraphemes, type ComparedChar } from "@/lib/engines/graphemeEngine";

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
