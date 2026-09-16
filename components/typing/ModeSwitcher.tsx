"use client";

import type { BanglaCategory, Duration, Language, KeyboardMode, TestMode, TestSettings, WordCount } from "@/lib/types";

interface ModeSwitcherProps {
  settings: TestSettings;
  onChange: (next: Partial<TestSettings>) => void;
  locked: boolean;
}

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "english", label: "English" },
  { value: "bangla", label: "বাংলা" },
];

const KEYBOARD_MODES: { value: KeyboardMode; label: string; forLanguage: Language }[] = [
  { value: "english", label: "English", forLanguage: "english" },
  { value: "avro", label: "Avro Phonetic", forLanguage: "bangla" },
  { value: "bijoy", label: "Bijoy Bayanno", forLanguage: "bangla" },
];

const TEST_MODES: { value: TestMode; label: string }[] = [
  { value: "time", label: "Time" },
  { value: "words", label: "Words" },
  { value: "practice", label: "Practice" },
  { value: "custom", label: "Custom" },
];

const DURATIONS: Duration[] = [15, 30, 60];
const WORD_COUNTS: WordCount[] = [10, 25, 50, 100];
const CATEGORIES: { value: BanglaCategory; label: string }[] = [
  { value: "general", label: "General" },
  { value: "formal", label: "Office" },
  { value: "exam", label: "Exam" },
  { value: "journalism", label: "News" },
  { value: "casual", label: "Casual" },
];

function Pill({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`px-3.5 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out ${
        active
          ? "bg-accent text-accent-contrast shadow-sm shadow-accent/30"
          : "bg-surface-2/50 text-text-dim hover:bg-surface-2 hover:text-text hover:-translate-y-px"
      } ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer active:scale-95"}`}
    >
      {children}
    </button>
  );
}

export default function ModeSwitcher({ settings, onChange, locked }: ModeSwitcherProps) {
  const availableKeyboardModes = KEYBOARD_MODES.filter((m) => m.forLanguage === settings.language);

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <div className="flex gap-1.5">
        {LANGUAGES.map((l) => (
          <Pill
            key={l.value}
            active={settings.language === l.value}
            disabled={locked}
            onClick={() =>
              onChange({
                language: l.value,
                keyboardMode: l.value === "english" ? "english" : "avro",
              })
            }
          >
            {l.label}
          </Pill>
        ))}
      </div>

      <div className="w-px h-5 bg-border" />

      <div className="flex gap-1.5">
        {availableKeyboardModes.map((m) => (
          <Pill
            key={m.value}
            active={settings.keyboardMode === m.value}
            disabled={locked}
            onClick={() => onChange({ keyboardMode: m.value })}
          >
            {m.label}
          </Pill>
        ))}
      </div>

      <div className="w-px h-5 bg-border" />

      <div className="flex gap-1.5">
        {TEST_MODES.map((m) => (
          <Pill
            key={m.value}
            active={settings.testMode === m.value}
            disabled={locked}
            onClick={() => onChange({ testMode: m.value })}
          >
            {m.label}
          </Pill>
        ))}
      </div>

      {settings.testMode === "time" && (
        <>
          <div className="w-px h-5 bg-border" />
          <div className="flex gap-1.5">
            {DURATIONS.map((d) => (
              <Pill key={d} active={settings.duration === d} disabled={locked} onClick={() => onChange({ duration: d })}>
                {d}s
              </Pill>
            ))}
          </div>
        </>
      )}

      {settings.testMode === "words" && (
        <>
          <div className="w-px h-5 bg-border" />
          <div className="flex gap-1.5">
            {WORD_COUNTS.map((w) => (
              <Pill key={w} active={settings.wordCount === w} disabled={locked} onClick={() => onChange({ wordCount: w })}>
                {w}
              </Pill>
            ))}
          </div>
        </>
      )}

      {settings.language === "bangla" && settings.testMode !== "custom" && (
        <>
          <div className="w-px h-5 bg-border" />
          <div className="flex gap-1.5">
            {CATEGORIES.map((c) => (
              <Pill key={c.value} active={settings.category === c.value} disabled={locked} onClick={() => onChange({ category: c.value })}>
                {c.label}
              </Pill>
            ))}
          </div>
        </>
      )}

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
