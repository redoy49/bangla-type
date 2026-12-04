"use client";

import { LuShieldAlert } from "react-icons/lu";
import Segmented from "@/components/ui/Segmented";
import type { BanglaCategory, Duration, Language, KeyboardMode, TestMode, TestSettings, WordCount } from "@/lib/types";

interface ModeSwitcherProps {
  settings: TestSettings;
  onChange: (next: Partial<TestSettings>) => void;
  locked: boolean;
}

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "english", label: "EN" },
  { value: "bangla", label: "বাংলা" },
];

const KEYBOARD_MODES: { value: KeyboardMode; label: string; forLanguage: Language }[] = [
  { value: "english", label: "English", forLanguage: "english" },
  { value: "avro", label: "Avro", forLanguage: "bangla" },
  { value: "bijoy", label: "Bijoy", forLanguage: "bangla" },
];

const TEST_MODES: { value: TestMode; label: string }[] = [
  { value: "time", label: "Time" },
  { value: "words", label: "Words" },
  { value: "practice", label: "Practice" },
  { value: "custom", label: "Custom" },
];

const DURATIONS: { value: `${Duration}`; label: string }[] = [
  { value: "15", label: "15s" },
  { value: "30", label: "30s" },
  { value: "60", label: "60s" },
];
const WORD_COUNTS: { value: `${WordCount}`; label: string }[] = [
  { value: "10", label: "10" },
  { value: "25", label: "25" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
];
const CATEGORIES: { value: BanglaCategory; label: string }[] = [
  { value: "general", label: "General" },
  { value: "formal", label: "Office" },
  { value: "exam", label: "Exam" },
  { value: "journalism", label: "News" },
  { value: "casual", label: "Casual" },
];

export default function ModeSwitcher({ settings, onChange, locked }: ModeSwitcherProps) {
  const availableKeyboardModes = KEYBOARD_MODES.filter((m) => m.forLanguage === settings.language);

  return (
    <div className="flex flex-wrap items-center gap-2.5 text-sm">
      <Segmented
        groupId="language"
        options={LANGUAGES}
        value={settings.language}
        disabled={locked}
        onChange={(l) => onChange({ language: l, keyboardMode: l === "english" ? "english" : "avro" })}
      />

      <Segmented
        groupId="keyboardMode"
        options={availableKeyboardModes}
        value={settings.keyboardMode}
        disabled={locked}
        onChange={(m) => onChange({ keyboardMode: m })}
      />

      <Segmented
        groupId="testMode"
        options={TEST_MODES}
        value={settings.testMode}
        disabled={locked}
        onChange={(m) => onChange({ testMode: m })}
      />

      {settings.testMode === "time" && (
        <Segmented
          groupId="duration"
          options={DURATIONS}
          value={String(settings.duration) as `${Duration}`}
          disabled={locked}
          onChange={(d) => onChange({ duration: Number(d) as Duration })}
        />
      )}

      {settings.testMode === "words" && (
        <Segmented
          groupId="wordCount"
          options={WORD_COUNTS}
          value={String(settings.wordCount) as `${WordCount}`}
          disabled={locked}
          onChange={(w) => onChange({ wordCount: Number(w) as WordCount })}
        />
      )}

      {settings.language === "bangla" && settings.testMode !== "custom" && (
        <Segmented
          groupId="category"
          options={CATEGORIES}
          value={settings.category}
          disabled={locked}
          onChange={(c) => onChange({ category: c })}
        />
      )}

      <button
        type="button"
        disabled={locked}
        onClick={() => onChange({ examMode: !settings.examMode })}
        title="Exam Mode: disable Backspace"
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
          settings.examMode
            ? "border-accent bg-accent/15 text-accent"
            : "border-border bg-surface-2/50 text-text-dim hover:text-text"
        } ${locked ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <LuShieldAlert size={13} />
        Exam (No Backspace)
      </button>

      {settings.testMode === "custom" && (
        <textarea
          disabled={locked}
          value={settings.customText}
          onChange={(e) => onChange({ customText: e.target.value })}
          placeholder="Paste or type custom text here…"
          className="w-full mt-2 rounded-lg bg-surface-2/70 border border-border p-2 text-text text-sm min-h-16 disabled:opacity-40"
        />
      )}
    </div>
  );
}
