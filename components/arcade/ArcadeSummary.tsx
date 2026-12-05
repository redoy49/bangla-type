"use client";

import { LuArrowRight, LuRotateCcw, LuSparkles, LuStar } from "react-icons/lu";
import type { ArcadeMode, StageId } from "@/lib/arcade/curriculum";

interface ArcadeSummaryProps {
  cleared: boolean;
  mode: ArcadeMode;
  stageTitle: string;
  stageId: StageId;
  score: number;
  maxCombo: number;
  accuracy: number;
  firedCount: number;
  stars: 1 | 2 | 3;
  sessionMisses: Record<string, number>;
  hasNextStage: boolean;
  onPlayAgain: () => void;
  onNextStage: () => void;
  onDrillWeak: () => void;
}

export default function ArcadeSummary({
  cleared,
  mode,
  stageTitle,
  score,
  maxCombo,
  accuracy,
  firedCount,
  stars,
  sessionMisses,
  hasNextStage,
  onPlayAgain,
  onNextStage,
  onDrillWeak,
}: ArcadeSummaryProps) {
  const missedEntries = Object.entries(sessionMisses)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const glyphFont = mode === "english" ? "var(--font-mono)" : "var(--font-bangla)";

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-bg/85 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface/95 p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-accent font-semibold">
              {cleared ? "Stage Cleared" : "Shield Breached · Game Over"}
            </span>
            <h2 className="text-xl font-bold text-text mt-0.5">{stageTitle}</h2>
          </div>
          {cleared && (
            <div className="flex items-center gap-1 pt-1" aria-label={`${stars} out of 3 stars`}>
              {[1, 2, 3].map((n) => (
                <LuStar
                  key={n}
                  size={18}
                  className={
                    n <= stars
                      ? "fill-accent text-accent"
                      : "text-text-faint opacity-35"
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* 4-metric Swiss summary grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-surface-2/80 border border-border px-3 py-2">
            <div className="font-mono text-[10px] text-text-faint uppercase">Score</div>
            <div className="font-mono text-lg font-bold text-text tabular-nums">{score}</div>
          </div>
          <div className="rounded-xl bg-surface-2/80 border border-border px-3 py-2">
            <div className="font-mono text-[10px] text-text-faint uppercase">Combo</div>
            <div className="font-mono text-lg font-bold text-accent tabular-nums">x{maxCombo}</div>
          </div>
          <div className="rounded-xl bg-surface-2/80 border border-border px-3 py-2">
            <div className="font-mono text-[10px] text-text-faint uppercase">Accuracy</div>
            <div className="font-mono text-lg font-bold text-text tabular-nums">{accuracy}%</div>
          </div>
          <div className="rounded-xl bg-surface-2/80 border border-border px-3 py-2">
            <div className="font-mono text-[10px] text-text-faint uppercase">Fired</div>
            <div className="font-mono text-lg font-bold text-text tabular-nums">{firedCount}</div>
          </div>
        </div>

        {missedEntries.length > 0 && (
          <div className="rounded-xl border border-border/80 bg-surface-2/40 p-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-text-faint mb-2">
              Missed This Wave
            </div>
            <div className="flex flex-wrap gap-1.5">
              {missedEntries.slice(0, 8).map(([glyph, count]) => (
                <span
                  key={glyph}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-accent/35 bg-accent/10 text-sm text-text"
                >
                  <span style={{ fontFamily: glyphFont }}>{glyph}</span>
                  <span className="font-mono text-[10px] text-accent">×{count}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-2 border border-border hover:border-accent/50 text-xs font-semibold text-text transition-colors cursor-pointer"
          >
            <LuRotateCcw size={14} />
            Play Again
          </button>

          {missedEntries.length > 0 && (
            <button
              type="button"
              onClick={onDrillWeak}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-2 border border-accent/40 hover:bg-accent/10 text-xs font-semibold text-accent transition-colors cursor-pointer"
            >
              <LuSparkles size={14} />
              Drill Weak
            </button>
          )}

          {cleared && hasNextStage && (
            <button
              type="button"
              onClick={onNextStage}
              className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-contrast text-xs font-semibold transition-colors cursor-pointer"
            >
              Next Stage
              <LuArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
