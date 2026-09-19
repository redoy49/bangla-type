"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { LuCheck, LuRotateCcw, LuShare2, LuTrophy } from "react-icons/lu";
import type { FinalResult } from "@/lib/engines/coreEngine";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import { useCountUp } from "@/hooks/useCountUp";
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

  // Staggered count-up: each stat starts a little after the last, so the
  // results screen reveals as a quick cascade rather than popping in fully
  // formed. Decimals matches each value's own precision (accuracy is the
  // only stat with fractional resolution) so the settled value is exact.
  const animWpm = useCountUp(result.wpm, { delayMs: 0 });
  const animAccuracy = useCountUp(result.accuracy, { decimals: 2, delayMs: 60 });
  const animConsistency = useCountUp(result.consistency, { delayMs: 120 });
  const animRawWpm = useCountUp(result.rawWpm, { delayMs: 180 });
  const animCpm = useCountUp(result.cpm, { delayMs: 240 });
  const animBackspaces = useCountUp(result.backspaces, { delayMs: 300 });
  const animSkillScore = useCountUp(skillScore, { delayMs: 420, durationMs: 900 });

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
    <div className="animate-result-reveal rounded-xl border border-border bg-surface/80 p-8 flex flex-col gap-6">
      {isPersonalBest && (
        <span className="self-start text-xs font-semibold uppercase tracking-wider text-accent bg-accent/10 px-2 py-1 rounded">
          New personal best
        </span>
      )}

      <div className="flex flex-wrap gap-10">
        <Stat label="WPM" value={animWpm} />
        <Stat label="Accuracy" value={`${animAccuracy}%`} />
        <Stat label="Consistency" value={`${animConsistency}%`} />
        <Stat label="Raw WPM" value={animRawWpm} />
        <Stat label="CPM" value={animCpm} />
        <Stat label="Backspaces" value={animBackspaces} />
      </div>

      <div className="flex items-center gap-4 border-t border-border pt-6">
        <div className="flex flex-col gap-1">
          <span className="text-text-faint text-xs uppercase tracking-wider">Bangla Skill Score</span>
          <span className="text-3xl font-bold text-accent">{animSkillScore}</span>
        </div>
        <span className="flex items-center gap-1.5 text-sm font-medium text-text-dim bg-surface-2 px-3 py-1.5 rounded-full">
          <LuTrophy size={14} className="text-accent" />
          {skillLevel}
        </span>
      </div>

      <div className="flex gap-3 pt-2">
        <motion.button
          onClick={onRestart}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent text-accent-contrast font-semibold shadow-sm shadow-accent/30 transition-colors duration-200 hover:bg-accent-hover"
        >
          <LuRotateCcw size={16} />
          Restart <span className="opacity-70 font-normal">(Esc)</span>
        </motion.button>
        <motion.button
          onClick={handleShare}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-surface-2 text-text font-medium transition-colors duration-200 hover:bg-border"
        >
          {copied ? <LuCheck size={16} /> : <LuShare2 size={16} />}
          {copied ? "Copied!" : "Share result"}
        </motion.button>
      </div>
    </div>
  );
}
