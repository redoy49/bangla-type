"use client";

import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { LuCheck, LuRotateCcw, LuShare2, LuTarget, LuTrophy } from "react-icons/lu";
import type { FinalResult } from "@/lib/engines/coreEngine";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import { useCountUp } from "@/hooks/useCountUp";
import type { TestSettings } from "@/lib/types";

interface ResultScreenProps {
  result: FinalResult;
  settings: TestSettings;
  isPersonalBest: boolean;
  onRestart: () => void;
  onPracticeWeak?: () => void;
}

function WpmSparkline({ samples }: { samples: number[] }) {
  if (samples.length < 2) return null;
  const max = Math.max(...samples, 1);
  const min = Math.min(...samples, 0);
  const span = Math.max(1, max - min);
  const width = 180;
  const height = 34;

  const points = samples
    .map((v, i) => {
      const x = (i / (samples.length - 1)) * (width - 8) + 4;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="shrink-0">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-accent"
        points={points}
      />
    </svg>
  );
}

export default function ResultScreen({
  result,
  settings,
  isPersonalBest,
  onRestart,
  onPracticeWeak,
}: ResultScreenProps) {
  const [copied, setCopied] = useState(false);
  const reduceMotion = useReducedMotion();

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

  const animWpm = useCountUp(result.wpm, { delayMs: 0 });
  const animAccuracy = useCountUp(result.accuracy, { decimals: 2, delayMs: 50 });
  const animConsistency = useCountUp(result.consistency, { delayMs: 100 });
  const animRawWpm = useCountUp(result.rawWpm, { delayMs: 150 });
  const animCpm = useCountUp(result.cpm, { delayMs: 200 });
  const animBackspaces = useCountUp(result.backspaces, { delayMs: 250 });
  const animSkillScore = useCountUp(skillScore, { delayMs: 320, durationMs: 750 });

  const weakChars = useMemo(
    () =>
      Object.entries(result.mistakeMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [result.mistakeMap]
  );

  const shareText = `I typed ${result.wpm} WPM at ${result.accuracy}% accuracy on BanglaType (${settings.language === "bangla" ? settings.keyboardMode : "English"} mode) — ${skillLevel}`;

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
      // user cancelled share sheet
    }
  }

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="tray-recessed"
    >
      <div className="border-gradient-1px rounded-[11px] bg-surface overflow-hidden flex flex-col">
        {/* Swiss 4-column primary stat strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-border">
          <div className="p-5 border-b sm:border-b-0 border-r border-border flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">WPM</span>
              {isPersonalBest && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-accent bg-accent/15 px-1.5 py-0.5 rounded">
                  Best
                </span>
              )}
            </div>
            <span className="font-mono text-3xl font-bold text-accent tabular-nums">{animWpm}</span>
          </div>

          <div className="p-5 border-b sm:border-b-0 sm:border-r border-border flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Accuracy</span>
            <span className="font-mono text-3xl font-bold text-text tabular-nums">{animAccuracy}%</span>
          </div>

          <div className="p-5 border-r border-border flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Consistency</span>
            <span className="font-mono text-3xl font-bold text-text tabular-nums">{animConsistency}%</span>
          </div>

          <div className="p-5 flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Skill Score</span>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-accent tabular-nums">{animSkillScore}</span>
              <span className="inline-flex items-center gap-1 text-xs text-text-dim">
                <LuTrophy size={12} className="text-accent" />
                {skillLevel}
              </span>
            </div>
          </div>
        </div>

        {/* Secondary telemetry & WPM curve row */}
        <div className="px-5 py-3.5 border-b border-border/70 bg-bg/35 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5 font-mono text-text-dim tabular-nums">
            <span>
              Raw <strong className="text-text">{animRawWpm}</strong>
            </span>
            <span>
              CPM <strong className="text-text">{animCpm}</strong>
            </span>
            <span>
              Backspaces <strong className="text-text">{animBackspaces}</strong>
            </span>
          </div>
          <WpmSparkline samples={result.wpmSamples} />
        </div>

        {/* Bottom action & weak-keys dock */}
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {weakChars.length > 0 ? (
              <>
                <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint mr-1">
                  Mistakes
                </span>
                {weakChars.map(([ch, count]) => (
                  <span
                    key={ch}
                    title={`${count} mistakes`}
                    className="inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-lg bg-danger/10 border border-danger/35 text-text text-base"
                    style={{ fontFamily: settings.language === "bangla" ? "var(--font-bangla)" : "var(--font-mono)" }}
                  >
                    {ch}
                  </span>
                ))}
              </>
            ) : (
              <span className="text-xs text-text-dim">Clean run — zero character mistakes.</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-accent text-accent-contrast text-sm font-semibold transition-colors duration-150 hover:bg-accent-hover cursor-pointer"
            >
              <LuRotateCcw size={15} />
              Restart <span className="opacity-75 font-normal">(Esc)</span>
            </button>
            {onPracticeWeak && weakChars.length > 0 && (
              <button
                type="button"
                onClick={onPracticeWeak}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-surface-2 border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent/40 cursor-pointer"
              >
                <LuTarget size={15} className="text-accent" />
                Practice weak keys
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-surface-2 border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent/40 cursor-pointer"
            >
              {copied ? <LuCheck size={15} /> : <LuShare2 size={15} />}
              {copied ? "Copied!" : "Share"}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
