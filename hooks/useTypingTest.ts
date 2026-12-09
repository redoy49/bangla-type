"use client";

/**
 * useTypingTest — the React glue between the pure engines, the caret-tracked
 * <input> (with full OS IME & 3-mode Bijoy Bayanno support), leaderboard
 * anti-cheat telemetry, live key highlighting, and the UI.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { transliterateAvro } from "@/lib/engines/avroEngine";
import {
  convertBijoyAnsiToUnicode,
  hasBijoyAnsiSignature,
  isLikelyBijoyAnsiPrefix,
} from "@/lib/engines/bijoyAnsiConverter";
import { assembleBijoyKeystrokes, type BijoyKeyEvent } from "@/lib/engines/bijoyEngine";
import {
  computeLiveStats,
  computeWordAlignedStats,
  getComparedChars,
  isTimeExpired,
  isWordCountReached,
  type FinalResult,
  type LiveStats,
  type TestStatus,
} from "@/lib/engines/coreEngine";
import { isValidClusterPrefix, normalizeText, splitGraphemes } from "@/lib/engines/graphemeEngine";
import {
  playBackspaceClick,
  playErrorTone,
  playKeyClick,
  playWordCommit,
  preloadSoundPack,
} from "@/lib/sound";
import { getMistakeHeatmap, loadHistory } from "@/lib/storage";
import type { InputPipelineSource, TestSettings } from "@/lib/types";
import { calculateConsistency } from "@/lib/utils/accuracy";
import { containsBangla } from "@/lib/utils/unicodeHelper";
import {
  generateAlphabetWords,
  generateDailyWords,
  generatePassageWords,
  generateWords,
} from "@/lib/wordGenerator";

const STATS_INTERVAL_MS = 250;
const WORD_BATCH = 40;
const CONTROL_KEYS = new Set([
  "Shift", "Control", "Alt", "Meta", "CapsLock", "Tab",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown", "Delete", "Insert",
  "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
]);

export interface UseTypingTestOptions {
  overrideWords?: string[];
}

export interface UseTypingTestApi {
  status: TestStatus;
  words: string[];
  wordGraphemes: string[][];
  typedWords: string[];
  currentWordIndex: number;
  currentTyped: string;
  pendingHint: string | null;
  romanBuffer: string;
  detectedPipeline: InputPipelineSource;
  activeKeyCode: string | null;
  bijoyEvents: BijoyKeyEvent[];
  sessionToken: string | null;
  comparedCurrentWord: ReturnType<typeof getComparedChars>;
  liveStats: LiveStats;
  result: FinalResult | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  getKeystrokeDeltas: () => number[];
  handleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  handleKeyUp: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  handleInput: (e: React.FormEvent<HTMLInputElement>) => void;
  handleCompositionStart: () => void;
  handleCompositionEnd: (e: React.CompositionEvent<HTMLInputElement>) => void;
  setPipelineOverride: (pipeline: InputPipelineSource | null) => void;
  restart: () => void;
  locale: string;
}

function defaultPipelineForSettings(settings: TestSettings): InputPipelineSource {
  if (settings.language === "english") return "english";
  return settings.keyboardMode === "avro" ? "built-in-avro" : "built-in-bijoy";
}

function isTimedMode(mode: TestSettings["testMode"]): boolean {
  return mode === "time" || mode === "passage" || mode === "daily";
}

export function useTypingTest(
  settings: TestSettings,
  options?: UseTypingTestOptions
): UseTypingTestApi {
  const locale = settings.language === "bangla" ? "bn" : "en";
  const overrideWords = options?.overrideWords;

  const [status, setStatus] = useState<TestStatus>("idle");
  const [words, setWords] = useState<string[]>(() => overrideWords ?? []);
  const [typedWords, setTypedWords] = useState<string[]>([]);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [currentTyped, setCurrentTyped] = useState("");
  const [pendingHint, setPendingHint] = useState<string | null>(null);
  const [romanBuffer, setRomanBuffer] = useState("");
  const [activeKeyCode, setActiveKeyCode] = useState<string | null>(null);
  const [bijoyEvents, setBijoyEvents] = useState<BijoyKeyEvent[]>([]);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [detectedPipeline, setDetectedPipeline] = useState<InputPipelineSource>(() =>
    defaultPipelineForSettings(settings)
  );
  const [liveStats, setLiveStats] = useState<LiveStats>(() =>
    computeLiveStats([], [], null, Date.now(), 0)
  );
  const [result, setResult] = useState<FinalResult | null>(null);

  // --- Refs: hot-path state ---
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rawInputRef = useRef("");
  const wordRawInputsRef = useRef<string[]>([]);
  const bijoyEventsRef = useRef<BijoyKeyEvent[]>([]);
  const wordBijoyEventsRef = useRef<BijoyKeyEvent[][]>([]);
  const isComposingRef = useRef(false);
  const keyHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastKeyMetaRef = useRef<{
    key: string;
    shiftKey: boolean;
    code: string;
    altKey: boolean;
    timeStamp: number;
  } | null>(null);
  const lastShiftDownAtRef = useRef(0);
  const syntheticAnsiSignalRef = useRef(false);
  const pipelineOverrideRef = useRef<InputPipelineSource | null>(null);
  const detectedPipelineRef = useRef<InputPipelineSource>(defaultPipelineForSettings(settings));

  const startTimeRef = useRef<number | null>(null);
  const lastKeyAtRef = useRef<number | null>(null);
  const keystrokeDeltasRef = useRef<number[]>([]);
  const backspaceCountRef = useRef(0);
  const totalKeystrokesRef = useRef(0);
  const mistakeKeystrokesRef = useRef(0);
  const wpmSamplesRef = useRef<number[]>([]);
  const rawWpmSamplesRef = useRef<number[]>([]);
  const errorSamplesRef = useRef<number[]>([]);
  const mistakeMapRef = useRef<Record<string, number>>({});
  const rafRef = useRef<number | null>(null);
  const lastStatsAtRef = useRef(0);
  const statusRef = useRef<TestStatus>("idle");
  const wordsRef = useRef<string[]>([]);
  const typedWordsRef = useRef<string[]>([]);
  const currentTypedRef = useRef("");
  const currentIndexRef = useRef(0);
  const sessionTokenRef = useRef<string | null>(null);
  const sessionSeqRef = useRef(0);

  useEffect(() => {
    sessionTokenRef.current = sessionToken;
  }, [sessionToken]);

  useEffect(() => {
    statusRef.current = status;
    wordsRef.current = words;
    typedWordsRef.current = typedWords;
    currentTypedRef.current = currentTyped;
    currentIndexRef.current = currentWordIndex;
  }, [status, words, typedWords, currentTyped, currentWordIndex]);

  useEffect(() => {
    detectedPipelineRef.current = detectedPipeline;
  }, [detectedPipeline]);

  const wordGraphemes = useMemo(
    () => words.map((w) => splitGraphemes(w, locale)),
    [words, locale]
  );

  const comparedCurrentWord = useMemo(() => {
    const target = wordGraphemes[currentWordIndex] ?? [];
    const typed = splitGraphemes(currentTyped, locale);
    return getComparedChars(target, typed);
  }, [wordGraphemes, currentWordIndex, currentTyped, locale]);

  const clearDomInput = useCallback(() => {
    rawInputRef.current = "";
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, []);

  const fetchSignedSession = useCallback(async () => {
    if (overrideWords) return;
    if (!isTimedMode(settings.testMode)) {
      sessionTokenRef.current = null;
      setSessionToken(null);
      return;
    }
    const seq = ++sessionSeqRef.current;
    try {
      const res = await fetch("/api/leaderboard/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: settings.language,
          keyboardMode: settings.keyboardMode,
          testMode: settings.testMode,
          duration: settings.duration,
          wordCount: settings.wordCount,
          category: settings.category,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { sessionToken?: string; words?: string[] };
      if (
        seq === sessionSeqRef.current &&
        statusRef.current === "idle" &&
        data.sessionToken &&
        Array.isArray(data.words)
      ) {
        sessionTokenRef.current = data.sessionToken;
        setSessionToken(data.sessionToken);
        setWords(data.words);
      }
    } catch {
      // Offline / network failure gracefully falls back to local words
    }
  }, [
    overrideWords,
    settings.testMode,
    settings.language,
    settings.keyboardMode,
    settings.duration,
    settings.wordCount,
    settings.category,
  ]);

  const resetInternal = useCallback(
    (freshWords: string[]) => {
      setWords(freshWords);
      setTypedWords([]);
      setCurrentWordIndex(0);
      setCurrentTyped("");
      setPendingHint(null);
      setRomanBuffer("");
      setActiveKeyCode(null);
      setBijoyEvents([]);
      sessionSeqRef.current += 1;
      sessionTokenRef.current = null;
      setSessionToken(null);
      setResult(null);
      setStatus("idle");

      const initialPipeline =
        pipelineOverrideRef.current ?? defaultPipelineForSettings(settings);
      setDetectedPipeline(initialPipeline);
      detectedPipelineRef.current = initialPipeline;

      clearDomInput();
      wordRawInputsRef.current = [];
      bijoyEventsRef.current = [];
      wordBijoyEventsRef.current = [];
      isComposingRef.current = false;
      syntheticAnsiSignalRef.current = false;
      startTimeRef.current = null;
      lastKeyAtRef.current = null;
      keystrokeDeltasRef.current = [];
      backspaceCountRef.current = 0;
      totalKeystrokesRef.current = 0;
      mistakeKeystrokesRef.current = 0;
      wpmSamplesRef.current = [];
      rawWpmSamplesRef.current = [];
      errorSamplesRef.current = [];
      mistakeMapRef.current = {};
      setLiveStats(computeLiveStats([], [], null, Date.now(), 0));
    },
    [clearDomInput, settings]
  );

  const buildFreshWords = useCallback((): string[] => {
    if (overrideWords && overrideWords.length > 0) {
      return overrideWords;
    }
    if (settings.testMode === "custom" && settings.customText.trim()) {
      return settings.customText.trim().split(/\s+/);
    }
    if (settings.testMode === "alphabet") {
      return generateAlphabetWords(settings.language);
    }
    if (settings.testMode === "daily") {
      return generateDailyWords(settings.language);
    }
    if (settings.testMode === "passage") {
      return generatePassageWords(settings.language);
    }
    const count = settings.testMode === "words" ? settings.wordCount : WORD_BATCH;
    let weakChars: Set<string> | null = null;
    if (settings.testMode === "practice") {
      const heatmap = getMistakeHeatmap(loadHistory());
      const keys = Object.keys(heatmap);
      if (keys.length > 0) {
        weakChars = new Set(keys);
      }
    }
    return generateWords(settings.language, count, settings.category, weakChars);
  }, [overrideWords, settings]);

  useEffect(() => {
    if (statusRef.current === "running") return;
    pipelineOverrideRef.current = null;
    resetInternal(buildFreshWords());
    void fetchSignedSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    overrideWords,
    settings.language,
    settings.keyboardMode,
    settings.testMode,
    settings.duration,
    settings.wordCount,
    settings.category,
    settings.customText,
  ]);

  const finishTest = useCallback(
    (forcedEndTime?: number) => {
      setStatus("finished");
      statusRef.current = "finished";
      const now = forcedEndTime ?? performance.now();
      const stats = computeWordAlignedStats({
        targetWords: wordsRef.current,
        typedWords: typedWordsRef.current,
        currentTyped: currentTypedRef.current,
        locale,
        startTime: startTimeRef.current,
        now,
        backspaceCount: backspaceCountRef.current,
        totalKeystrokes: totalKeystrokesRef.current,
        mistakeKeystrokes: mistakeKeystrokesRef.current,
      });
      const consistency = calculateConsistency(wpmSamplesRef.current);
      setResult({
        ...stats,
        consistency,
        wpmSamples: [...wpmSamplesRef.current],
        rawWpmSamples: [...rawWpmSamplesRef.current],
        errorSamples: [...errorSamplesRef.current],
        mistakeMap: { ...mistakeMapRef.current },
      });
      setLiveStats(stats);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    },
    [locale]
  );

  useEffect(() => {
    if (status !== "running") return;

    const tick = () => {
      const now = performance.now();
      if (now - lastStatsAtRef.current >= STATS_INTERVAL_MS) {
        lastStatsAtRef.current = now;
        const stats = computeWordAlignedStats({
          targetWords: wordsRef.current,
          typedWords: typedWordsRef.current,
          currentTyped: currentTypedRef.current,
          locale,
          startTime: startTimeRef.current,
          now,
          backspaceCount: backspaceCountRef.current,
          totalKeystrokes: totalKeystrokesRef.current,
          mistakeKeystrokes: mistakeKeystrokesRef.current,
        });
        setLiveStats(stats);
        wpmSamplesRef.current.push(stats.wpm);
        rawWpmSamplesRef.current.push(stats.rawWpm);
        errorSamplesRef.current.push(stats.incorrectChars + stats.extraChars);

        if (
          !overrideWords &&
          isTimedMode(settings.testMode) &&
          isTimeExpired(startTimeRef.current, now, settings.duration)
        ) {
          const exactEnd =
            startTimeRef.current !== null
              ? startTimeRef.current + settings.duration * 1000
              : now;
          finishTest(exactEnd);
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [status, overrideWords, settings.testMode, settings.duration, locale, finishTest]);

  const ensureMoreWords = useCallback(() => {
    if (overrideWords) return;
    if (settings.testMode !== "time") return;
    // Never mutate a server-signed word list mid-run (already pre-sized to 100-600 words)
    if (sessionTokenRef.current) return;
    if (currentIndexRef.current >= wordsRef.current.length - 10) {
      const more = generateWords(settings.language, WORD_BATCH, settings.category);
      setWords((prev) => [...prev, ...more]);
    }
  }, [overrideWords, settings.testMode, settings.language, settings.category]);

  const startIfNeeded = useCallback(() => {
    const now = performance.now();
    if (statusRef.current === "idle") {
      startTimeRef.current = now;
      lastKeyAtRef.current = now;
      lastStatsAtRef.current = now;
      setStatus("running");
      statusRef.current = "running";
    } else if (lastKeyAtRef.current !== null) {
      keystrokeDeltasRef.current.push(Math.round(now - lastKeyAtRef.current));
      lastKeyAtRef.current = now;
    }
  }, []);

  const trackMistakes = useCallback((target: string[], typed: string[]) => {
    for (let i = 0; i < Math.min(target.length, typed.length); i++) {
      if (target[i] !== typed[i]) {
        mistakeMapRef.current[target[i]] = (mistakeMapRef.current[target[i]] ?? 0) + 1;
      }
    }
  }, []);

  const emitTypingSound = useCallback(
    (nextTyped: string) => {
      const target = wordGraphemes[currentIndexRef.current] ?? [];
      const typedG = splitGraphemes(nextTyped, locale);
      const lastIdx = typedG.length - 1;
      const isMismatch =
        lastIdx >= 0 && (lastIdx >= target.length || typedG[lastIdx] !== target[lastIdx]);
      const isPartialValid =
        isMismatch &&
        locale === "bn" &&
        lastIdx >= 0 &&
        lastIdx < target.length &&
        isValidClusterPrefix(target[lastIdx], typedG[lastIdx]);

      const isTrueError = isMismatch && !isPartialValid;
      totalKeystrokesRef.current += 1;
      if (isTrueError) {
        mistakeKeystrokesRef.current += 1;
      }

      if (!settings.soundEnabled) return;
      if (isTrueError) playErrorTone();
      else playKeyClick(lastKeyMetaRef.current?.code);
    },
    [settings.soundEnabled, wordGraphemes, locale]
  );

  const commitWord = useCallback(() => {
    const idx = currentIndexRef.current;
    const target = wordGraphemes[idx] ?? [];
    const typed = splitGraphemes(currentTypedRef.current, locale);
    trackMistakes(target, typed);
    totalKeystrokesRef.current += 1;
    if (settings.soundEnabled) playWordCommit();

    setTypedWords((prev) => [...prev, currentTypedRef.current]);
    wordRawInputsRef.current.push(rawInputRef.current);
    wordBijoyEventsRef.current.push([...bijoyEventsRef.current]);

    setCurrentTyped("");
    setPendingHint(null);
    setRomanBuffer("");
    bijoyEventsRef.current = [];
    setBijoyEvents([]);
    clearDomInput();
    setCurrentWordIndex((prev) => prev + 1);

    const isFiniteList =
      Boolean(overrideWords) ||
      settings.testMode === "words" ||
      settings.testMode === "passage" ||
      settings.testMode === "daily" ||
      settings.testMode === "alphabet" ||
      settings.testMode === "custom";

    if (isFiniteList && isWordCountReached(idx + 1, wordsRef.current.length)) {
      finishTest();
      return;
    }
    ensureMoreWords();
  }, [
    wordGraphemes,
    locale,
    trackMistakes,
    settings.soundEnabled,
    settings.testMode,
    overrideWords,
    clearDomInput,
    finishTest,
    ensureMoreWords,
  ]);

  const applyRawValue = useCallback(
    (rawValue: string, isBackspace: boolean) => {
      const prevRaw = rawInputRef.current;
      rawInputRef.current = rawValue;

      if (settings.language === "english") {
        setDetectedPipeline("english");
        setCurrentTyped(rawValue);
        setPendingHint(null);
        setRomanBuffer("");
        if (!isBackspace) emitTypingSound(rawValue);
        return;
      }

      if (containsBangla(rawValue)) {
        const normalized = normalizeText(rawValue);
        setDetectedPipeline("external-unicode");
        detectedPipelineRef.current = "external-unicode";
        setCurrentTyped(normalized);
        setPendingHint(null);
        setRomanBuffer("");
        if (!isBackspace) emitTypingSound(normalized);
        return;
      }

      if (settings.keyboardMode === "avro") {
        setDetectedPipeline("built-in-avro");
        setRomanBuffer(rawValue);
        const nextTyped = transliterateAvro(rawValue);
        setCurrentTyped(nextTyped);
        setPendingHint(null);
        if (!isBackspace) emitTypingSound(nextTyped);
        return;
      }

      const override = pipelineOverrideRef.current;
      const shouldUseAnsi =
        override === "external-bijoy-classic" ||
        (override !== "built-in-bijoy" &&
          (detectedPipelineRef.current === "external-bijoy-classic" ||
            hasBijoyAnsiSignature(rawValue) ||
            syntheticAnsiSignalRef.current));

      if (shouldUseAnsi) {
        setDetectedPipeline("external-bijoy-classic");
        detectedPipelineRef.current = "external-bijoy-classic";
        const nextTyped = convertBijoyAnsiToUnicode(rawValue);
        setCurrentTyped(nextTyped);
        setPendingHint(null);
        if (!isBackspace) emitTypingSound(nextTyped);
        return;
      }

      if (rawValue.length === 0) {
        bijoyEventsRef.current = [];
      } else if (rawValue.length < prevRaw.length) {
        const removed = prevRaw.length - rawValue.length;
        bijoyEventsRef.current = bijoyEventsRef.current.slice(
          0,
          Math.max(0, bijoyEventsRef.current.length - removed)
        );
      } else if (rawValue.length > prevRaw.length) {
        const added = rawValue.slice(prevRaw.length);
        const meta = lastKeyMetaRef.current;
        for (let i = 0; i < added.length; i++) {
          const ch = added[i];
          const shiftKey =
            meta && added.length === 1
              ? meta.shiftKey
              : /[A-Z~!@#$%^&*()_+{}|:"<>?]/.test(ch);
          bijoyEventsRef.current.push({ key: ch, shiftKey });
        }
      }

      const assembled = assembleBijoyKeystrokes(bijoyEventsRef.current);
      setBijoyEvents([...bijoyEventsRef.current]);

      if (
        !override &&
        currentIndexRef.current === 0 &&
        rawValue.length >= 1 &&
        isLikelyBijoyAnsiPrefix(rawValue, assembled.output, wordsRef.current[0] ?? "")
      ) {
        setDetectedPipeline("external-bijoy-classic");
        detectedPipelineRef.current = "external-bijoy-classic";
        const ansiOut = convertBijoyAnsiToUnicode(rawValue);
        setCurrentTyped(ansiOut);
        setPendingHint(null);
        if (!isBackspace) emitTypingSound(ansiOut);
        return;
      }

      setDetectedPipeline("built-in-bijoy");
      detectedPipelineRef.current = "built-in-bijoy";
      setCurrentTyped(assembled.output);
      setPendingHint(assembled.pendingHint);
      if (!isBackspace) emitTypingSound(assembled.output);
    },
    [settings.language, settings.keyboardMode, emitTypingSound]
  );

  const handleInput = useCallback(
    (e: React.FormEvent<HTMLInputElement>) => {
      if (statusRef.current === "finished") {
        clearDomInput();
        return;
      }
      if (isComposingRef.current) {
        const val = e.currentTarget.value;
        if (containsBangla(val)) {
          startIfNeeded();
          setDetectedPipeline("external-unicode");
          setCurrentTyped(normalizeText(val));
        }
        return;
      }

      const val = e.currentTarget.value;
      const isBackspace = val.length < rawInputRef.current.length;

      if (val.endsWith(" ") || val.endsWith("\n")) {
        const trimmed = val.slice(0, -1);
        if (trimmed.length > 0) {
          startIfNeeded();
          applyRawValue(trimmed, false);
          commitWord();
        } else {
          clearDomInput();
        }
        return;
      }

      if (val.length === 0 && rawInputRef.current.length === 0) return;

      startIfNeeded();
      applyRawValue(val, isBackspace);
    },
    [startIfNeeded, applyRawValue, commitWord, clearDomInput]
  );

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e: React.CompositionEvent<HTMLInputElement>) => {
      isComposingRef.current = false;
      if (statusRef.current === "finished") {
        clearDomInput();
        return;
      }
      const val = e.currentTarget.value;
      if (val.endsWith(" ")) {
        const trimmed = val.slice(0, -1);
        if (trimmed.length > 0) {
          startIfNeeded();
          applyRawValue(trimmed, false);
          commitWord();
        } else {
          clearDomInput();
        }
        return;
      }
      if (val.length > 0) {
        startIfNeeded();
        applyRawValue(val, false);
      }
    },
    [startIfNeeded, applyRawValue, commitWord, clearDomInput]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") return;
      if (statusRef.current === "finished") {
        e.preventDefault();
        return;
      }

      if (settings.soundEnabled) {
        preloadSoundPack();
      }

      if (e.code) {
        setActiveKeyCode(e.code);
        if (keyHighlightTimerRef.current) clearTimeout(keyHighlightTimerRef.current);
        keyHighlightTimerRef.current = setTimeout(() => setActiveKeyCode(null), 140);
      }

      if (e.ctrlKey && e.altKey && (e.key.toLowerCase() === "b" || e.key.toLowerCase() === "v")) {
        syntheticAnsiSignalRef.current = false;
        pipelineOverrideRef.current = null;
        if (settings.keyboardMode === "bijoy") {
          setDetectedPipeline("built-in-bijoy");
          detectedPipelineRef.current = "built-in-bijoy";
        }
        return;
      }

      if (e.key === "Shift") {
        lastShiftDownAtRef.current = e.timeStamp;
        return;
      }

      if (e.key.length === 1) {
        const isUnicodeInjected = e.code === "" || e.code === "Unidentified";
        if (isUnicodeInjected && !containsBangla(e.key)) {
          syntheticAnsiSignalRef.current = true;
        }
        lastKeyMetaRef.current = {
          key: e.key,
          shiftKey: e.shiftKey,
          code: e.code,
          altKey: e.altKey,
          timeStamp: e.timeStamp,
        };
      }

      if (isComposingRef.current || e.nativeEvent.isComposing || e.key === "Process") {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (CONTROL_KEYS.has(e.key)) return;

      if (e.key === "Backspace") {
        if (settings.examMode) {
          e.preventDefault();
          return;
        }
        backspaceCountRef.current += 1;
        if (settings.soundEnabled) playBackspaceClick();

        if (rawInputRef.current.length === 0) {
          e.preventDefault();
          const prevIdx = currentIndexRef.current - 1;
          if (prevIdx < 0 || typedWordsRef.current.length === 0) return;

          const prevTyped = typedWordsRef.current[typedWordsRef.current.length - 1];
          const prevRaw = wordRawInputsRef.current.pop() ?? "";
          const prevBijoy = wordBijoyEventsRef.current.pop() ?? [];

          setTypedWords((prev) => prev.slice(0, -1));
          setCurrentWordIndex(prevIdx);
          rawInputRef.current = prevRaw;
          bijoyEventsRef.current = prevBijoy;
          setBijoyEvents([...prevBijoy]);
          if (inputRef.current) {
            inputRef.current.value = prevRaw;
          }
          setCurrentTyped(prevTyped);
          if (settings.keyboardMode === "avro") {
            setRomanBuffer(prevRaw);
          } else if (
            settings.keyboardMode === "bijoy" &&
            detectedPipelineRef.current === "built-in-bijoy"
          ) {
            setPendingHint(assembleBijoyKeystrokes(prevBijoy).pendingHint);
          } else {
            setPendingHint(null);
          }
        }
        return;
      }

      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (currentTypedRef.current.length === 0) {
          clearDomInput();
          return;
        }
        commitWord();
      }
    },
    [
      settings.examMode,
      settings.soundEnabled,
      settings.keyboardMode,
      clearDomInput,
      commitWord,
    ]
  );

  const handleKeyUp = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === "Shift" &&
      lastKeyMetaRef.current &&
      e.timeStamp - lastShiftDownAtRef.current < 6 &&
      e.timeStamp - lastKeyMetaRef.current.timeStamp < 6
    ) {
      syntheticAnsiSignalRef.current = true;
    }
  }, []);

  const setPipelineOverride = useCallback(
    (pipeline: InputPipelineSource | null) => {
      pipelineOverrideRef.current = pipeline;
      syntheticAnsiSignalRef.current = pipeline === "external-bijoy-classic";
      const next = pipeline ?? defaultPipelineForSettings(settings);
      setDetectedPipeline(next);
      detectedPipelineRef.current = next;
      if (rawInputRef.current.length > 0) {
        applyRawValue(rawInputRef.current, false);
      }
    },
    [settings, applyRawValue]
  );

  const restart = useCallback(() => {
    resetInternal(buildFreshWords());
    void fetchSignedSession();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [resetInternal, buildFreshWords, fetchSignedSession]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (keyHighlightTimerRef.current) clearTimeout(keyHighlightTimerRef.current);
    };
  }, []);

  return {
    status,
    words,
    wordGraphemes,
    typedWords,
    currentWordIndex,
    currentTyped,
    pendingHint,
    romanBuffer,
    detectedPipeline,
    activeKeyCode,
    bijoyEvents,
    sessionToken,
    comparedCurrentWord,
    liveStats,
    result,
    inputRef,
    getKeystrokeDeltas: () => [...keystrokeDeltasRef.current],
    handleKeyDown,
    handleKeyUp,
    handleInput,
    handleCompositionStart,
    handleCompositionEnd,
    setPipelineOverride,
    restart,
    locale,
  };
}
