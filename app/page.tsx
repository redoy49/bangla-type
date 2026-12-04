"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { LuGhost, LuKeyboard, LuSwords } from "react-icons/lu";
import { useTypingTest } from "@/hooks/useTypingTest";
import TypingArea from "@/components/typing/TypingArea";
import StatsPanel from "@/components/typing/StatsPanel";
import ModeSwitcher from "@/components/typing/ModeSwitcher";
import ResultScreen from "@/components/typing/ResultScreen";
import KeymapGuide from "@/components/typing/KeymapGuide";
import LiveKeyboardDeck from "@/components/typing/LiveKeyboardDeck";
import CaretControl from "@/components/typing/CaretControl";
import SoundToggle from "@/components/ui/SoundToggle";
import AdSlot from "@/components/ads/AdSlot";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import { BANGLA_FONT_OPTIONS, ENGLISH_FONT_OPTIONS } from "@/lib/fonts";
import { preloadSoundPack, setSoundOptions } from "@/lib/sound";
import {
  getPersonalBest,
  loadHistory,
  loadSettings,
  recordDailyStreak,
  saveHistoryEntry,
  saveSettings,
} from "@/lib/storage";
import type {
  BanglaFont,
  CaretStyle,
  EnglishFont,
  InputPipelineSource,
  TestHistoryEntry,
  TestSettings,
  TextSize,
} from "@/lib/types";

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
  soundEnabled: true,
  soundVolume: 0.75,
  muteErrorTone: false,
  banglaFont: "solaimani",
  englishFont: "roboto-mono",
  textSize: "lg",
  ghostCaret: true,
  caretStyle: "line",
};

export default function HomePage() {
  const router = useRouter();
  const [settings, setSettings] = useState<TestSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [isPersonalBest, setIsPersonalBest] = useState(false);
  const [showKeymap, setShowKeymap] = useState(false);
  const [showLiveDeck, setShowLiveDeck] = useState(false);
  const [creatingRace, setCreatingRace] = useState(false);
  const savedResultRef = useRef<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings(loadSettings(DEFAULT_SETTINGS));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveSettings(settings);
  }, [settings, hydrated]);

  useEffect(() => {
    setSoundOptions({
      volume: settings.soundVolume ?? 0.75,
      muteError: settings.muteErrorTone ?? false,
    });
    if (settings.soundEnabled) preloadSoundPack();
  }, [settings.soundEnabled, settings.soundVolume, settings.muteErrorTone]);

  const ghostWpm =
    hydrated && settings.ghostCaret !== false
      ? (getPersonalBest(loadHistory(), settings.language, settings.keyboardMode)?.wpm ?? null)
      : null;

  const test = useTypingTest(settings);
  const { restart } = test;

  useEffect(() => {
    function onGlobalKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        restart();
      }
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [restart]);

  useEffect(() => {
    if (!test.result || savedResultRef.current === test.result.elapsedMs) return;
    savedResultRef.current = test.result.elapsedMs;

    const history = loadHistory();
    const previousBest = getPersonalBest(history, settings.language, settings.keyboardMode);
    const beatBest = !previousBest || test.result.wpm > previousBest.wpm;
    setIsPersonalBest(beatBest);

    const totalChars =
      test.result.correctChars + test.result.incorrectChars + test.result.extraChars;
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

  async function handleStartRace() {
    setCreatingRace(true);
    try {
      const res = await fetch("/api/race", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: settings.language,
          wordCount: settings.wordCount,
        }),
      });
      const data = (await res.json()) as { roomId?: string };
      if (data.roomId) {
        router.push(`/race/${data.roomId}`);
      }
    } finally {
      setCreatingRace(false);
    }
  }

  const locked = test.status === "running";

  return (
    <div className="flex-1 flex flex-col max-w-7xl w-full mx-auto px-6 py-8 gap-6">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className={`tray-recessed transition-opacity duration-200 ${
          locked ? "opacity-35 hover:opacity-80" : "opacity-100"
        }`}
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
            volume={settings.soundVolume ?? 0.75}
            muteErrorTone={settings.muteErrorTone ?? false}
            onToggle={() =>
              setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            onVolumeChange={(v) => setSettings((prev) => ({ ...prev, soundVolume: v }))}
            onToggleErrorTone={() =>
              setSettings((prev) => ({ ...prev, muteErrorTone: !prev.muteErrorTone }))
            }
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
          <StatsPanel
            stats={test.liveStats}
            settings={settings}
            running={locked}
            ghostWpm={ghostWpm}
          />

          <TypingArea
            wordGraphemes={test.wordGraphemes}
            typedWords={test.typedWords}
            currentWordIndex={test.currentWordIndex}
            currentTyped={test.currentTyped}
            pendingHint={test.pendingHint}
            locale={test.locale}
            disabled={false}
            running={locked}
            ghostWpm={ghostWpm}
            banglaFont={settings.banglaFont ?? "solaimani"}
            englishFont={settings.englishFont ?? "roboto-mono"}
            textSize={settings.textSize ?? "lg"}
            caretStyle={settings.caretStyle ?? "line"}
            inputRef={test.inputRef}
            onKeyDown={test.handleKeyDown}
            onKeyUp={test.handleKeyUp}
            onInput={test.handleInput}
            onCompositionStart={test.handleCompositionStart}
            onCompositionEnd={test.handleCompositionEnd}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-faint">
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

              <button
                type="button"
                disabled={creatingRace || locked}
                onClick={handleStartRace}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-border bg-surface-2/60 text-text-dim hover:text-accent hover:border-accent/40 transition-colors cursor-pointer disabled:opacity-40"
              >
                <LuSwords size={12} />
                {creatingRace ? "Creating…" : "1v1 Race"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {settings.language === "bangla" ? (
                <select
                  aria-label="Bangla Font"
                  disabled={locked}
                  value={settings.banglaFont ?? "solaimani"}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      banglaFont: e.target.value as BanglaFont,
                    }))
                  }
                  className="px-2 py-1 rounded-md border border-border bg-surface-2/60 text-text-dim outline-none cursor-pointer disabled:opacity-40"
                >
                  {BANGLA_FONT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="English Font"
                  disabled={locked}
                  value={settings.englishFont ?? "roboto-mono"}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      englishFont: e.target.value as EnglishFont,
                    }))
                  }
                  className="px-2 py-1 rounded-md border border-border bg-surface-2/60 text-text-dim outline-none cursor-pointer disabled:opacity-40"
                >
                  {ENGLISH_FONT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Text Size"
                disabled={locked}
                value={settings.textSize ?? "lg"}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    textSize: e.target.value as TextSize,
                  }))
                }
                className="px-2 py-1 rounded-md border border-border bg-surface-2/60 text-text-dim outline-none cursor-pointer disabled:opacity-40"
              >
                <option value="md">M</option>
                <option value="lg">L</option>
                <option value="xl">XL</option>
              </select>

              <CaretControl
                styleMode={settings.caretStyle ?? "line"}
                onStyleChange={(caretStyle: CaretStyle) =>
                  setSettings((prev) => ({ ...prev, caretStyle }))
                }
              />

              <button
                type="button"
                disabled={locked}
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    ghostCaret: prev.ghostCaret === false,
                  }))
                }
                title="Ghost Caret — races against your Personal Best WPM once you complete 1 test in this layout"
                className={`flex items-center gap-1 px-2 py-1 rounded-md border transition-colors cursor-pointer disabled:opacity-40 ${
                  settings.ghostCaret !== false
                    ? "border-accent/40 bg-accent/10 text-accent"
                    : "border-border bg-surface-2/60 text-text-dim"
                }`}
              >
                <LuGhost size={12} />
                Ghost
              </button>

              <button
                type="button"
                onClick={() => setShowLiveDeck((v) => !v)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                  showLiveDeck
                    ? "border-accent/40 bg-accent/10 text-accent"
                    : "border-border bg-surface-2/60 text-text-dim hover:text-text"
                }`}
              >
                <LuKeyboard size={13} />
                Live Deck
              </button>

              {settings.language === "bangla" && (
                <button
                  type="button"
                  onClick={() => setShowKeymap((v) => !v)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-border bg-surface-2/60 text-text-dim hover:text-text transition-colors cursor-pointer"
                >
                  {showKeymap ? "Hide keymap" : "Keymap"}
                </button>
              )}
            </div>
          </div>

          {showLiveDeck && (
            <LiveKeyboardDeck
              keyboardMode={settings.keyboardMode}
              activeKeyCode={test.activeKeyCode}
              targetWord={test.words[test.currentWordIndex] ?? ""}
              currentTyped={test.currentTyped}
            />
          )}

          {settings.language === "bangla" && showKeymap && (
            <KeymapGuide mode={settings.keyboardMode} />
          )}
        </motion.div>
      ) : (
        <div
          className="mt-4 flex flex-col gap-6"
          onKeyDown={(e) => e.key === "Escape" && test.restart()}
          tabIndex={-1}
        >
          <ResultScreen
            result={test.result!}
            settings={settings}
            isPersonalBest={isPersonalBest}
            targetWords={test.words}
            typedWords={test.typedWords}
            currentTyped={test.currentTyped}
            sessionToken={test.sessionToken}
            keystrokeDeltas={test.getKeystrokeDeltas()}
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
