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
      <span className="text-neutral-500 text-xs uppercase tracking-wider">{label}</span>
      <span className="text-2xl font-semibold text-neutral-100 tabular-nums">{value}</span>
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
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-8 flex flex-col gap-6">
      {isPersonalBest && (
        <span className="self-start text-xs font-semibold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2 py-1 rounded">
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

      <div className="flex items-center gap-4 border-t border-neutral-800 pt-6">
        <div className="flex flex-col gap-1">
          <span className="text-neutral-500 text-xs uppercase tracking-wider">Bangla Skill Score</span>
          <span className="text-3xl font-bold text-amber-400">{skillScore}</span>
        </div>
        <span className="text-sm font-medium text-neutral-300 bg-neutral-800 px-3 py-1.5 rounded-lg">
          {skillLevel}
        </span>
      </div>

      <div className="flex gap-3 pt-2">
        <button
          onClick={onRestart}
          className="px-4 py-2 rounded-lg bg-amber-400 text-neutral-900 font-semibold hover:bg-amber-300 transition-colors"
        >
          Restart (Esc)
        </button>
        <button
          onClick={handleShare}
          className="px-4 py-2 rounded-lg bg-neutral-800 text-neutral-200 font-medium hover:bg-neutral-700 transition-colors"
        >
          {copied ? "Copied!" : "Share result"}
        </button>
      </div>
    </div>
  );
}
