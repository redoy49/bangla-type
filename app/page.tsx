"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { LuKeyboard } from "react-icons/lu";
import { useTypingTest } from "@/hooks/useTypingTest";
import TypingArea from "@/components/typing/TypingArea";
import StatsPanel from "@/components/typing/StatsPanel";
import ModeSwitcher from "@/components/typing/ModeSwitcher";
import ResultScreen from "@/components/typing/ResultScreen";
import KeymapGuide from "@/components/typing/KeymapGuide";
import SoundToggle from "@/components/ui/SoundToggle";
import AdSlot from "@/components/ads/AdSlot";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import { preloadSoundPack } from "@/lib/sound";
import {
  getPersonalBest,
  loadHistory,
  loadSettings,
  recordDailyStreak,
  saveHistoryEntry,
  saveSettings,
} from "@/lib/storage";
import type { InputPipelineSource, TestHistoryEntry, TestSettings } from "@/lib/types";

const PIPELINE_LABEL: Record<InputPipelineSource, string> = {
  english: "English QWERTY",
  "built-in-avro": "Avro Phonetic (Built-in)",
  "built-in-bijoy": "Bijoy Bayanno (Built-in)",
  "external-bijoy-classic": "External Bijoy Classic (ANSI → Unicode)",
  "external-unicode": "External Unicode / OS IME",
};

const DEFAULT_SETTINGS: TestSettings = {
  language: "english",
  keyboardMode: "english",
  testMode: "time",
  duration: 30,
  wordCount: 25,
  category: "general",
  customText: "",
  soundEnabled: false,
};

export default function HomePage() {
  const [settings, setSettings] = useState<TestSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [isPersonalBest, setIsPersonalBest] = useState(false);
  const [showKeymap, setShowKeymap] = useState(false);
  const savedResultRef = useRef<number | null>(null); // guards against double-saving one result

  useEffect(() => {
    // One-time read of localStorage, unavailable during SSR — see the same
    // justification in ThemeProvider.tsx.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings(loadSettings(DEFAULT_SETTINGS));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveSettings(settings);
  }, [settings, hydrated]);

  useEffect(() => {
    if (settings.soundEnabled) preloadSoundPack();
  }, [settings.soundEnabled]);

  const test = useTypingTest(settings);

  useEffect(() => {
    function onGlobalKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        test.restart();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [test.restart]);

  useEffect(() => {
    if (!test.result || savedResultRef.current === test.result.elapsedMs) return;
    savedResultRef.current = test.result.elapsedMs;

    const history = loadHistory();
    const previousBest = getPersonalBest(history, settings.language, settings.keyboardMode);
    const beatBest = !previousBest || test.result.wpm > previousBest.wpm;
    setIsPersonalBest(beatBest);

    const totalChars = test.result.correctChars + test.result.incorrectChars + test.result.extraChars;
    const skillScore = calculateSkillScore({
      wpm: test.result.wpm,
      accuracy: test.result.accuracy,
      consistency: test.result.consistency,
      backspaces: test.result.backspaces,
      totalChars,
    });

    const entry: TestHistoryEntry & { mistakeMap?: Record<string, number> } = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      language: settings.language,
      keyboardMode: settings.keyboardMode,
      testMode: settings.testMode,
      wpm: test.result.wpm,
      accuracy: test.result.accuracy,
      consistency: test.result.consistency,
      correctChars: test.result.correctChars,
      incorrectChars: test.result.incorrectChars,
      durationMs: test.result.elapsedMs,
      skillScore,
      skillLevel: getSkillLevel(skillScore),
      mistakeMap: test.result.mistakeMap,
    };

    saveHistoryEntry(entry);
    recordDailyStreak();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [test.result]);

  const locked = test.status === "running";

  return (
    <div className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-6 py-8 gap-6">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className={`tray-recessed transition-opacity duration-200 ${locked ? "opacity-35 hover:opacity-80" : "opacity-100"}`}
      >
        <div className="border-gradient-1px rounded-[11px] bg-surface px-3.5 py-2.5 flex items-start justify-between gap-3">
          <div className="flex-1">
            <ModeSwitcher
              settings={settings}
              onChange={(next) => setSettings((prev) => ({ ...prev, ...next }))}
              locked={locked}
            />
          </div>
          <SoundToggle
            enabled={settings.soundEnabled}
            onToggle={() => setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
          />
        </div>
      </motion.div>

      {test.status !== "finished" ? (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-4 mt-2"
        >
          <StatsPanel stats={test.liveStats} settings={settings} running={test.status === "running"} />
          <TypingArea
            wordGraphemes={test.wordGraphemes}
            typedWords={test.typedWords}
            currentWordIndex={test.currentWordIndex}
            currentTyped={test.currentTyped}
            pendingHint={test.pendingHint}
            locale={test.locale}
            disabled={false}
            inputRef={test.inputRef}
            onKeyDown={test.handleKeyDown}
            onKeyUp={test.handleKeyUp}
            onInput={test.handleInput}
            onCompositionStart={test.handleCompositionStart}
            onCompositionEnd={test.handleCompositionEnd}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-faint">
            <div className="flex flex-wrap items-center gap-2">
              {settings.language === "bangla" ? (
                <>
                  <span className="px-2 py-0.5 rounded-md bg-surface-2/70 border border-border text-text-dim">
                    {PIPELINE_LABEL[test.detectedPipeline]}
                  </span>
                  {settings.keyboardMode === "avro" && test.romanBuffer && (
                    <span className="font-mono text-accent">
                      {test.romanBuffer} → {test.currentTyped || "…"}
                    </span>
                  )}
                  {settings.keyboardMode === "bijoy" && (
                    <button
                      type="button"
                      onClick={() =>
                        test.setPipelineOverride(
                          test.detectedPipeline === "external-bijoy-classic"
                            ? "built-in-bijoy"
                            : "external-bijoy-classic"
                        )
                      }
                      className="underline decoration-dotted hover:text-text transition-colors cursor-pointer"
                    >
                      {test.detectedPipeline === "external-bijoy-classic"
                        ? "Switch to Built-in Bijoy"
                        : "Using Bijoy Classic software?"}
                    </button>
                  )}
                </>
              ) : (
                <span>Start typing to begin. Press Esc to restart.</span>
              )}
            </div>

            {settings.language === "bangla" && (
              <button
                type="button"
                onClick={() => setShowKeymap((v) => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-surface-2/60 text-text-dim hover:text-text transition-colors cursor-pointer"
              >
                <LuKeyboard size={13} />
                {showKeymap ? "Hide keymap" : "Keymap"}
              </button>
            )}
          </div>
          {settings.language === "bangla" && showKeymap && (
            <KeymapGuide mode={settings.keyboardMode} />
          )}
        </motion.div>
      ) : (
        <div className="mt-4 flex flex-col gap-6" onKeyDown={(e) => e.key === "Escape" && test.restart()} tabIndex={-1}>
          <ResultScreen
            result={test.result!}
            settings={settings}
            isPersonalBest={isPersonalBest}
            onRestart={test.restart}
            onPracticeWeak={() => {
              setSettings((prev) => ({ ...prev, testMode: "practice" }));
            }}
          />
          <AdSlot slot="results-page" format="horizontal" />
        </div>
      )}
    </div>
  );
}
