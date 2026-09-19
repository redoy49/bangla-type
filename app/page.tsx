"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTypingTest } from "@/hooks/useTypingTest";
import TypingArea from "@/components/typing/TypingArea";
import StatsPanel from "@/components/typing/StatsPanel";
import ModeSwitcher from "@/components/typing/ModeSwitcher";
import ResultScreen from "@/components/typing/ResultScreen";
import SoundToggle from "@/components/ui/SoundToggle";
import AdSlot from "@/components/ads/AdSlot";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import {
  getPersonalBest,
  loadHistory,
  loadSettings,
  recordDailyStreak,
  saveHistoryEntry,
  saveSettings,
} from "@/lib/storage";
import type { TestHistoryEntry, TestSettings } from "@/lib/types";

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
    <div className="flex-1 flex flex-col max-w-4xl w-full mx-auto px-6 py-10 gap-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="flex items-start justify-between gap-3"
      >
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
      </motion.div>

      {test.status !== "finished" ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: "easeOut" }}
          className="flex flex-col gap-4 mt-4"
        >
          <StatsPanel stats={test.liveStats} settings={settings} running={test.status === "running"} />
          <TypingArea
            wordGraphemes={test.wordGraphemes}
            typedWords={test.typedWords}
            currentWordIndex={test.currentWordIndex}
            currentTyped={test.currentTyped}
            locale={test.locale}
            disabled={false}
            onKeyDown={test.handleKeyDown}
          />
          <p className="text-text-faint text-xs">
            {settings.language === "bangla"
              ? settings.keyboardMode === "avro"
                ? "Type in English letters — Avro converts phonetically as you go (e.g. \"kobita\" → কবিতা)."
                : "Bijoy Bayanno layout active — type using standard Bijoy key positions."
              : "Start typing to begin. Press Esc to restart."}
          </p>
        </motion.div>
      ) : (
        <div className="mt-4 flex flex-col gap-6" onKeyDown={(e) => e.key === "Escape" && test.restart()} tabIndex={-1}>
          <ResultScreen
            result={test.result!}
            settings={settings}
            isPersonalBest={isPersonalBest}
            onRestart={test.restart}
          />
          <AdSlot slot="results-page" format="horizontal" />
        </div>
      )}
    </div>
  );
}
