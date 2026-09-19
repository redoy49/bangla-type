"use client";

/**
 * useTypingTest — the React glue between the pure engines and the UI.
 *
 * PERFORMANCE NOTES
 * - Hot-path buffers (roman phonetic buffer, backspace/keystroke counters,
 *   mistake map, wpm samples, start time) all live in refs. Mutating them
 *   never triggers a re-render.
 * - `typedGraphemes` (what's rendered as colored characters) updates once
 *   per keystroke via setState — this is the one render React must do for
 *   live visual feedback, but it's a cheap string/array update, not a full
 *   stats recompute.
 * - `liveStats` (WPM/accuracy/etc, an O(n) scan over typed text) is
 *   recomputed on a throttled requestAnimationFrame loop (~4x/sec) instead
 *   of on every keystroke, so fast typing bursts don't cause redundant work.
 * - The target word list is generated once per test and memoized in a ref;
 *   it is only extended (never rebuilt) when a time-based test runs low.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { transliterateAvro } from "@/lib/engines/avroEngine";
import { applyBijoyKey, type BijoyKeyEvent } from "@/lib/engines/bijoyEngine";
import { splitGraphemes } from "@/lib/engines/graphemeEngine";
import {
  computeLiveStats,
  getComparedChars,
  isTimeExpired,
  isWordCountReached,
  type FinalResult,
  type LiveStats,
  type TestStatus,
} from "@/lib/engines/coreEngine";
import { calculateConsistency } from "@/lib/utils/accuracy";
import { generateWords } from "@/lib/wordGenerator";
import { buildTestText } from "@/lib/utils/unicodeHelper";
import { playBackspaceClick, playErrorTone, playKeyClick, playWordCommit } from "@/lib/sound";
import type { TestSettings } from "@/lib/types";

const STATS_INTERVAL_MS = 250;
const WORD_BATCH = 40;
const CONTROL_KEYS = new Set([
  "Shift", "Control", "Alt", "Meta", "CapsLock", "Tab", "ArrowUp", "ArrowDown",
  "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Delete",
  "Insert", "F1","F2","F3","F4","F5","F6","F7","F8","F9","F10","F11","F12",
]);

export interface UseTypingTestApi {
  status: TestStatus;
  words: string[];
  wordGraphemes: string[][];
  typedWords: string[];
  currentWordIndex: number;
  currentTyped: string;
  comparedCurrentWord: ReturnType<typeof getComparedChars>;
  liveStats: LiveStats;
  result: FinalResult | null;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  restart: () => void;
  locale: string;
}

export function useTypingTest(settings: TestSettings): UseTypingTestApi {
  const locale = settings.language === "bangla" ? "bn" : "en";

  const [status, setStatus] = useState<TestStatus>("idle");
  const [words, setWords] = useState<string[]>([]);
  const [typedWords, setTypedWords] = useState<string[]>([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [currentTyped, setCurrentTyped] = useState("");
  const [liveStats, setLiveStats] = useState<LiveStats>(() =>
    computeLiveStats([], [], null, Date.now(), 0)
  );
  const [result, setResult] = useState<FinalResult | null>(null);

  // --- Refs: hot-path state that must not trigger re-renders ---
  const romanBufferRef = useRef("");
  const wordRomanBuffersRef = useRef<string[]>([]);
  const bijoyPendingRef = useRef<string | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const backspaceCountRef = useRef(0);
  const wpmSamplesRef = useRef<number[]>([]);
  const mistakeMapRef = useRef<Record<string, number>>({});
  const rafRef = useRef<number | null>(null);
  const lastStatsAtRef = useRef(0);
  const statusRef = useRef<TestStatus>("idle");
  const wordsRef = useRef<string[]>([]);
  const typedWordsRef = useRef<string[]>([]);
  const currentTypedRef = useRef("");
  const currentIndexRef = useRef(0);

  // Mirror the latest state into refs so event handlers (created once via
  // useCallback) can always read current values without needing every
  // state variable in their dependency array. Assigning in an effect
  // (rather than during render) keeps render pure — handlers only ever
  // run after commit anyway, so this is never stale when it matters.
  useEffect(() => {
    statusRef.current = status;
    wordsRef.current = words;
    typedWordsRef.current = typedWords;
    currentTypedRef.current = currentTyped;
    currentIndexRef.current = currentWordIndex;
  }, [status, words, typedWords, currentTyped, currentWordIndex]);

  const wordGraphemes = useMemo(
    () => words.map((w) => splitGraphemes(w, locale)),
    [words, locale]
  );

  const comparedCurrentWord = useMemo(() => {
    const target = wordGraphemes[currentWordIndex] ?? [];
    const typed = splitGraphemes(currentTyped, locale);
    return getComparedChars(target, typed);
  }, [wordGraphemes, currentWordIndex, currentTyped, locale]);

  const resetInternal = useCallback((freshWords: string[]) => {
    setWords(freshWords);
    setTypedWords([]);
    setCurrentWordIndex(0);
    setCurrentTyped("");
    setResult(null);
    setStatus("idle");
    romanBufferRef.current = "";
    wordRomanBuffersRef.current = [];
    bijoyPendingRef.current = null;
    startTimeRef.current = null;
    backspaceCountRef.current = 0;
    wpmSamplesRef.current = [];
    mistakeMapRef.current = {};
    setLiveStats(computeLiveStats([], [], null, Date.now(), 0));
  }, []);

  const buildFreshWords = useCallback((): string[] => {
    if (settings.testMode === "custom" && settings.customText.trim()) {
      return settings.customText.trim().split(/\s+/);
    }
    const count = settings.testMode === "words" ? settings.wordCount : WORD_BATCH;
    return generateWords(settings.language, count, settings.category);
  }, [settings]);

  // Regenerate the word list whenever settings change (only while idle —
  // switching mode mid-test is disabled at the UI layer, this is the data guard).
  useEffect(() => {
    if (statusRef.current === "running") return;
    resetInternal(buildFreshWords());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.language, settings.keyboardMode, settings.testMode, settings.duration, settings.wordCount, settings.category, settings.customText]);

  const finishTest = useCallback(() => {
    setStatus("finished");
    statusRef.current = "finished";
    const now = performance.now();
    const finalTyped = [...typedWordsRef.current, currentTypedRef.current].join(" ").trimEnd();
    const target = buildTestText(wordsRef.current);
    const targetG = splitGraphemes(target, locale);
    const typedG = splitGraphemes(finalTyped, locale);
    const stats = computeLiveStats(targetG, typedG, startTimeRef.current, now, backspaceCountRef.current);
    const consistency = calculateConsistency(wpmSamplesRef.current);
    setResult({ ...stats, consistency, wpmSamples: [...wpmSamplesRef.current], mistakeMap: { ...mistakeMapRef.current } });
    setLiveStats(stats);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, [locale]);

  // rAF loop: throttled live-stats recompute + timer expiry check.
  useEffect(() => {
    if (status !== "running") return;

    const tick = () => {
      const now = performance.now();
      if (now - lastStatsAtRef.current >= STATS_INTERVAL_MS) {
        lastStatsAtRef.current = now;
        const typedText = [...typedWordsRef.current, currentTypedRef.current].join(" ");
        const target = buildTestText(wordsRef.current);
        const targetG = splitGraphemes(target, locale);
        const typedG = splitGraphemes(typedText, locale);
        const stats = computeLiveStats(targetG, typedG, startTimeRef.current, now, backspaceCountRef.current);
        setLiveStats(stats);
        wpmSamplesRef.current.push(stats.wpm);

        if (settings.testMode === "time" && isTimeExpired(startTimeRef.current, now, settings.duration)) {
          finishTest();
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [status, settings.testMode, settings.duration, locale, finishTest]);

  const ensureMoreWords = useCallback(() => {
    if (settings.testMode !== "time") return;
    if (currentIndexRef.current >= wordsRef.current.length - 10) {
      const more = generateWords(settings.language, WORD_BATCH, settings.category);
      setWords((prev) => [...prev, ...more]);
    }
  }, [settings.testMode, settings.language, settings.category]);

  const startIfNeeded = useCallback(() => {
    if (statusRef.current === "idle") {
      startTimeRef.current = performance.now();
      lastStatsAtRef.current = startTimeRef.current;
      setStatus("running");
      statusRef.current = "running";
    }
  }, []);

  const trackMistakes = useCallback((target: string[], typed: string[]) => {
    for (let i = 0; i < Math.min(target.length, typed.length); i++) {
      if (target[i] !== typed[i]) {
        mistakeMapRef.current[target[i]] = (mistakeMapRef.current[target[i]] ?? 0) + 1;
      }
    }
  }, []);

  // Plays a soft click for a correctly-landed keystroke or a distinct low
  // tone when the most recently typed grapheme doesn't match the target —
  // gated behind the user's sound preference. Correctness is recomputed
  // independently here (cheap: one short word) rather than waiting on the
  // comparedCurrentWord memo, since that hasn't re-rendered yet at the
  // point this fires.
  const emitTypingSound = useCallback(
    (nextTyped: string) => {
      if (!settings.soundEnabled) return;
      const target = wordGraphemes[currentIndexRef.current] ?? [];
      const typedG = splitGraphemes(nextTyped, locale);
      const lastIdx = typedG.length - 1;
      const isError = lastIdx >= 0 && (lastIdx >= target.length || typedG[lastIdx] !== target[lastIdx]);
      if (isError) playErrorTone();
      else playKeyClick();
    },
    [settings.soundEnabled, wordGraphemes, locale]
  );

  const commitWord = useCallback(() => {
    const idx = currentIndexRef.current;
    const target = wordGraphemes[idx] ?? [];
    const typed = splitGraphemes(currentTypedRef.current, locale);
    trackMistakes(target, typed);
    if (settings.soundEnabled) playWordCommit();

    setTypedWords((prev) => [...prev, currentTypedRef.current]);
    wordRomanBuffersRef.current.push(romanBufferRef.current);
    setCurrentTyped("");
    romanBufferRef.current = "";
    bijoyPendingRef.current = null;
    setCurrentWordIndex((prev) => prev + 1);

    if (settings.testMode === "words" && isWordCountReached(idx + 1, settings.wordCount)) {
      finishTest();
      return;
    }
    ensureMoreWords();
  }, [wordGraphemes, locale, trackMistakes, settings.testMode, settings.wordCount, settings.soundEnabled, finishTest, ensureMoreWords]);

  const backspaceWithinWord = useCallback(() => {
    backspaceCountRef.current += 1;
    if (settings.soundEnabled) playBackspaceClick();

    if (settings.keyboardMode === "bijoy") {
      const { output, pendingPreBase } = applyBijoyKey(
        currentTypedRef.current,
        bijoyPendingRef.current,
        { key: "Backspace", shiftKey: false }
      );
      bijoyPendingRef.current = pendingPreBase;
      setCurrentTyped(output);
      return;
    }

    if (settings.keyboardMode === "avro") {
      if (romanBufferRef.current.length > 0) {
        romanBufferRef.current = romanBufferRef.current.slice(0, -1);
        setCurrentTyped(transliterateAvro(romanBufferRef.current));
        return;
      }
      // buffer empty: fall through to cross-word backspace below
    } else {
      if (currentTypedRef.current.length > 0) {
        const g = splitGraphemes(currentTypedRef.current, locale);
        g.pop();
        setCurrentTyped(g.join(""));
        return;
      }
    }

    // Cross word boundary: pull the previous word back into the buffer.
    const prevIdx = currentIndexRef.current - 1;
    if (prevIdx < 0 || typedWordsRef.current.length === 0) return;

    const prevWord = typedWordsRef.current[typedWordsRef.current.length - 1];
    const prevRoman = wordRomanBuffersRef.current.pop() ?? "";
    setTypedWords((prev) => prev.slice(0, -1));
    setCurrentWordIndex(prevIdx);
    setCurrentTyped(prevWord);
    romanBufferRef.current = prevRoman;
  }, [settings.keyboardMode, settings.soundEnabled, locale]);

  const handleCharacter = useCallback(
    (e: React.KeyboardEvent) => {
      let nextTyped: string;

      if (settings.keyboardMode === "avro") {
        // Only feed roman letters/punctuation into the phonetic buffer.
        if (e.key.length !== 1) return;
        romanBufferRef.current += e.key;
        nextTyped = transliterateAvro(romanBufferRef.current);
      } else if (settings.keyboardMode === "bijoy") {
        const bijoyEvent: BijoyKeyEvent = { key: e.key, shiftKey: e.shiftKey };
        const { output, pendingPreBase } = applyBijoyKey(
          currentTypedRef.current,
          bijoyPendingRef.current,
          bijoyEvent
        );
        bijoyPendingRef.current = pendingPreBase;
        nextTyped = output;
      } else {
        // English: raw passthrough of printable characters.
        if (e.key.length !== 1) return;
        nextTyped = currentTypedRef.current + e.key;
      }

      emitTypingSound(nextTyped);
      setCurrentTyped(nextTyped);
    },
    [settings.keyboardMode, emitTypingSound]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Escape is handled globally by the page (works even once this
      // element unmounts on the results screen) — ignore it here.
      if (e.key === "Escape") return;

      if (statusRef.current === "finished") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (CONTROL_KEYS.has(e.key)) return;

      e.preventDefault();
      startIfNeeded();

      if (e.key === "Backspace") {
        backspaceWithinWord();
        return;
      }

      if (e.key === " " || e.key === "Enter") {
        if (currentTypedRef.current.length === 0) return; // ignore leading/double spaces
        commitWord();
        return;
      }

      handleCharacter(e);
    },
    [startIfNeeded, backspaceWithinWord, commitWord, handleCharacter]
  );

  const restart = useCallback(() => {
    resetInternal(buildFreshWords());
  }, [resetInternal, buildFreshWords]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return {
    status,
    words,
    wordGraphemes,
    typedWords,
    currentWordIndex,
    currentTyped,
    comparedCurrentWord,
    liveStats,
    result,
    handleKeyDown,
    restart,
    locale,
  };
}

// Exposed for components that need the flattened grapheme comparison
// (e.g. a full-text view instead of word-by-word).
export function useFlatComparison(
  targetGraphemesFlat: string[],
  typedGraphemesFlat: string[]
) {
  return useMemo(
    () => getComparedChars(targetGraphemesFlat, typedGraphemesFlat),
    [targetGraphemesFlat, typedGraphemesFlat]
  );
}
