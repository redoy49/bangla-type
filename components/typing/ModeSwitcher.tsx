"use client";

import Segmented from "@/components/ui/Segmented";
import { getPassagePresets } from "@/lib/wordGenerator";
import type {
  Duration,
  KeyboardMode,
  Language,
  TestMode,
  TestSettings,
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

const TIME_DURATIONS: { value: `${Duration}`; label: string }[] = [
  { value: "30", label: "30s" },
  { value: "60", label: "60s" },
];

const EXAM_DURATIONS: { value: `${Duration}`; label: string }[] = [
  { value: "180", label: "3m" },
  { value: "300", label: "5m" },
];

export default function ModeSwitcher({ settings, onChange, locked }: ModeSwitcherProps) {
  const availableKeyboardModes = KEYBOARD_MODES.filter((m) => m.forLanguage === settings.language);
  const presets = getPassagePresets(settings.language);

  const testModes: { value: TestMode; label: string }[] = [
    { value: "time", label: "Time" },
    { value: "passage", label: "Govt Exam" },
    { value: "alphabet", label: settings.language === "bangla" ? "বর্ণমালা" : "Alphabet" },
    { value: "custom", label: "Custom" },
  ];

  const activeMode: TestMode =
    settings.testMode === "passage" ||
    settings.testMode === "alphabet" ||
    settings.testMode === "custom"
      ? settings.testMode
      : "time";

  const activeTimeDuration: `${Duration}` = settings.duration === 60 ? "60" : "30";
  const activeExamDuration: `${Duration}` = settings.duration === 300 ? "300" : "180";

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
        options={testModes}
        value={activeMode}
        disabled={locked}
        divided
        onChange={(m) => {
          if (m === "passage") {
            onChange({
              testMode: m,
              duration: settings.duration === 300 ? 300 : 180,
            });
          } else if (m === "time") {
            onChange({
              testMode: m,
              duration: settings.duration === 60 ? 60 : 30,
            });
          } else {
            onChange({ testMode: m });
          }
        }}
      />

      {activeMode === "time" && (
        <Segmented
          groupId="duration"
          options={TIME_DURATIONS}
          value={activeTimeDuration}
          disabled={locked}
          onChange={(d) => onChange({ duration: Number(d) as Duration })}
        />
      )}

      {activeMode === "passage" && (
        <Segmented
          groupId="examDuration"
          options={EXAM_DURATIONS}
          value={activeExamDuration}
          disabled={locked}
          onChange={(d) => onChange({ duration: Number(d) as Duration })}
        />
      )}

      {activeMode === "custom" && (
        <div className="w-full mt-2 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-text-faint font-mono uppercase tracking-wider mr-1">Presets:</span>
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={locked}
                onClick={() => onChange({ customText: p.text })}
                className="px-2.5 py-1 rounded-md border border-border bg-bg text-text-dim hover:text-text hover:border-accent transition-colors cursor-pointer"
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
            className="w-full rounded-lg bg-bg border border-border p-2.5 text-text text-sm min-h-16 disabled:opacity-40"
          />
        </div>
      )}
    </div>
  );
}
