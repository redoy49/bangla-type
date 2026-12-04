"use client";

import { LuShieldAlert } from "react-icons/lu";
import Segmented from "@/components/ui/Segmented";
import { getPassagePresets } from "@/lib/wordGenerator";
import type {
  BanglaCategory,
  Duration,
  KeyboardMode,
  Language,
  TestMode,
  TestSettings,
  WordCount,
} from "@/lib/types";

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
  { value: "passage", label: "Exam" },
  { value: "daily", label: "Daily" },
  { value: "practice", label: "Practice" },
  { value: "custom", label: "Custom" },
];

const TIME_DURATIONS: { value: `${Duration}`; label: string }[] = [
  { value: "15", label: "15s" },
  { value: "30", label: "30s" },
  { value: "60", label: "60s" },
];

const EXAM_DURATIONS: { value: `${Duration}`; label: string }[] = [
  { value: "60", label: "1m" },
  { value: "180", label: "3m" },
  { value: "300", label: "5m" },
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
  const presets = getPassagePresets(settings.language);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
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
        onChange={(m) => {
          if (m === "passage" && settings.duration < 60) {
            onChange({ testMode: m, duration: 180 });
          } else if (m === "daily") {
            onChange({ testMode: m, duration: 60 });
          } else if (m === "time" && settings.duration > 60) {
            onChange({ testMode: m, duration: 30 });
          } else {
            onChange({ testMode: m });
          }
        }}
      />

      {settings.testMode === "time" && (
        <Segmented
          groupId="duration"
          options={TIME_DURATIONS}
          value={String(settings.duration > 60 ? 30 : settings.duration) as `${Duration}`}
          disabled={locked}
          onChange={(d) => onChange({ duration: Number(d) as Duration })}
        />
      )}

      {settings.testMode === "passage" && (
        <Segmented
          groupId="examDuration"
          options={EXAM_DURATIONS}
          value={String(settings.duration < 60 ? 180 : settings.duration) as `${Duration}`}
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

      {settings.language === "bangla" &&
        (settings.testMode === "time" || settings.testMode === "words" || settings.testMode === "practice") && (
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
        title="Strict Mode: disable Backspace"
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
          settings.examMode
            ? "border-accent bg-accent/15 text-accent"
            : "border-border bg-surface-2/50 text-text-dim hover:text-text"
        } ${locked ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <LuShieldAlert size={13} />
        No Backspace
      </button>

      {settings.testMode === "custom" && (
        <div className="w-full mt-2 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-text-faint font-mono uppercase tracking-wider mr-1">Presets:</span>
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={locked}
                onClick={() => onChange({ customText: p.text })}
                className="px-2.5 py-1 rounded-md border border-border bg-surface-2/70 text-text-dim hover:text-text hover:border-accent/40 transition-colors cursor-pointer"
              >
                {p.title}
              </button>
            ))}
          </div>
          <textarea
            disabled={locked}
            value={settings.customText}
            onChange={(e) => onChange({ customText: e.target.value })}
            placeholder="Paste or type custom text here…"
            className="w-full rounded-lg bg-surface-2/70 border border-border p-2.5 text-text text-sm min-h-16 disabled:opacity-40"
          />
        </div>
      )}
    </div>
  );
}
