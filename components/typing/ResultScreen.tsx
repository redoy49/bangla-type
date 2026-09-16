"use client";

import { useMemo, useState } from "react";
import type { FinalResult } from "@/lib/engines/coreEngine";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import type { TestSettings } from "@/lib/types";

interface ResultScreenProps {
  result: FinalResult;
  settings: TestSettings;
  isPersonalBest: boolean;
  onRestart: () => void;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-text-faint text-xs uppercase tracking-wider">{label}</span>
      <span className="text-2xl font-semibold text-text tabular-nums">{value}</span>
    </div>
  );
}

export default function ResultScreen({ result, settings, isPersonalBest, onRestart }: ResultScreenProps) {
  const [copied, setCopied] = useState(false);

  const totalChars = result.correctChars + result.incorrectChars + result.extraChars;
  const skillScore = useMemo(
    () =>
      calculateSkillScore({
        wpm: result.wpm,
        accuracy: result.accuracy,
        consistency: result.consistency,
        backspaces: result.backspaces,
        totalChars,
      }),
    [result, totalChars]
  );
  const skillLevel = getSkillLevel(skillScore);

  const shareText = `I typed ${result.wpm} WPM at ${result.accuracy}% accuracy on BanglaType (${settings.language === "bangla" ? settings.keyboardMode : "English"} mode) — ${skillLevel} 🏆`;

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // user cancelled share sheet — no-op
    }
  }

  return (
    <div className="rounded-xl border border-border bg-surface/80 p-8 flex flex-col gap-6">
      {isPersonalBest && (
        <span className="self-start text-xs font-semibold uppercase tracking-wider text-accent bg-accent/10 px-2 py-1 rounded">
          New personal best
        </span>
      )}

      <div className="flex flex-wrap gap-10">
        <Stat label="WPM" value={result.wpm} />
        <Stat label="Accuracy" value={`${result.accuracy}%`} />
        <Stat label="Consistency" value={`${result.consistency}%`} />
        <Stat label="Raw WPM" value={result.rawWpm} />
        <Stat label="CPM" value={result.cpm} />
        <Stat label="Backspaces" value={result.backspaces} />
      </div>

      <div className="flex items-center gap-4 border-t border-border pt-6">
        <div className="flex flex-col gap-1">
          <span className="text-text-faint text-xs uppercase tracking-wider">Bangla Skill Score</span>
          <span className="text-3xl font-bold text-accent">{skillScore}</span>
        </div>
        <span className="text-sm font-medium text-text-dim bg-surface-2 px-3 py-1.5 rounded-lg">
          {skillLevel}
        </span>
      </div>

      <div className="flex gap-3 pt-2">
        <button
          onClick={onRestart}
          className="px-5 py-2.5 rounded-full bg-accent text-accent-contrast font-semibold shadow-sm shadow-accent/30 transition-all duration-200 ease-out hover:bg-accent-hover active:scale-95"
        >
          Restart (Esc)
        </button>
        <button
          onClick={handleShare}
          className="px-5 py-2.5 rounded-full bg-surface-2 text-text font-medium transition-all duration-200 ease-out hover:bg-border active:scale-95"
        >
          {copied ? "Copied!" : "Share result"}
        </button>
      </div>
    </div>
  );
}
