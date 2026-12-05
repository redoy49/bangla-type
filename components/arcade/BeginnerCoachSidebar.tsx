"use client";

import { LuCrosshair, LuFlame, LuSparkles } from "react-icons/lu";
import type { ArcadeMode, ArcadeTargetSpec, StageId } from "@/lib/arcade/curriculum";
import type { FallingTarget } from "@/lib/arcade/engine";

interface BeginnerCoachSidebarProps {
  mode: ArcadeMode;
  stageId: StageId;
  stageTitle: string;
  catalog: ArcadeTargetSpec[];
  activeTarget: FallingTarget | null;
  hintsEnabled: boolean;
  weakMisses: Record<string, number>;
  isPlaying: boolean;
  onSelectWeakDrill: () => void;
}

export default function BeginnerCoachSidebar({
  mode,
  stageId,
  stageTitle,
  catalog,
  activeTarget,
  hintsEnabled,
  weakMisses,
  isPlaying,
  onSelectWeakDrill,
}: BeginnerCoachSidebarProps) {
  const displaySpec = activeTarget?.spec ?? catalog[0] ?? null;
  const activeStepIndex = activeTarget?.stepProgress ?? 0;
  const glyphFont = mode === "english" ? "var(--font-mono)" : "var(--font-bangla)";

  const sortedWeak = Object.entries(weakMisses)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxMiss = sortedWeak[0]?.[1] ?? 1;

  return (
    <aside
      aria-label="Beginner coach panel"
      className="isolated-widget tray-recessed flex flex-col h-full"
    >
      <div className="border-gradient-1px rounded-[11px] bg-surface/95 p-3.5 flex flex-col gap-3 h-full justify-between">
        <div className="flex flex-col gap-3">
          {/* Card 1: Live Target Breakdown */}
          <div className="rounded-xl border border-accent/35 bg-surface-2/60 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-accent font-semibold">
                <LuCrosshair size={12} />
                Live Target Breakdown
              </span>
              {activeTarget && activeStepIndex > 0 && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent">
                  LOCKED
                </span>
              )}
            </div>

            {displaySpec ? (
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 shrink-0 rounded-xl bg-surface border border-accent/50 flex items-center justify-center text-3xl font-bold text-text shadow-inner"
                  style={{ fontFamily: glyphFont }}
                >
                  {displaySpec.glyph}
                </div>
                <div className="min-w-0 flex-1">
                  {hintsEnabled ? (
                    <div className="flex flex-wrap items-center gap-1">
                      {displaySpec.steps.map((s, idx) => {
                        const isDone = activeTarget !== null && idx < activeStepIndex;
                        const isNext = activeTarget === null ? idx === 0 : idx === activeStepIndex;
                        return (
                          <span key={`${s.code}-${idx}`} className="inline-flex items-center gap-1">
                            {idx > 0 && <span className="text-text-faint text-xs">→</span>}
                            <span
                              className={`font-mono text-xs px-2 py-0.5 rounded-md border ${
                                isDone
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                                  : isNext
                                    ? "border-accent bg-accent/20 text-accent font-semibold"
                                    : "border-border bg-surface text-text-dim"
                              }`}
                            >
                              {s.keyLabel}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="font-mono text-xs text-text-dim">
                      Hints hidden (memory test)
                    </span>
                  )}
                  <p className="text-xs text-text-dim mt-1.5 leading-snug">
                    {hintsEnabled ? displaySpec.coachNote : "Type matching key from memory"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-text-dim">Start wave to track incoming targets.</p>
            )}
          </div>

          {/* Card 2: Stage Cheat Sheet */}
          <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-mono text-[10px] uppercase tracking-widest text-text-faint font-semibold">
                {stageTitle} · Cheat Sheet
              </span>
              <span className="font-mono text-[10px] text-text-faint">
                {catalog.length} glyphs
              </span>
            </div>

            {hintsEnabled ? (
              <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
                {catalog.slice(0, 15).map((item) => {
                  const isCurrent = displaySpec?.glyph === item.glyph;
                  return (
                    <div
                      key={item.glyph}
                      className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg border text-xs transition-colors ${
                        isCurrent
                          ? "border-accent/60 bg-accent/15 text-text"
                          : "border-border/80 bg-surface/80 text-text-dim"
                      }`}
                    >
                      <span
                        className="text-base font-semibold text-text leading-none"
                        style={{ fontFamily: glyphFont }}
                      >
                        {item.glyph}
                      </span>
                      <span className="font-mono text-[10px] text-accent truncate max-w-[54px]">
                        {item.hintText}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-text-faint">
                Turn <b>Hints ON</b> anytime to reveal key sequences.
              </div>
            )}
          </div>

          {/* Card 3: Weak Letters Tracker */}
          <div className="rounded-xl border border-border bg-surface-2/40 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-text-faint font-semibold">
                <LuFlame size={12} className="text-accent" />
                Weak Letters Tracker
              </span>
            </div>

            {sortedWeak.length > 0 ? (
              <div className="flex flex-col gap-2">
                {sortedWeak.map(([glyph, misses]) => (
                  <div key={glyph}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-text font-medium flex items-center gap-1.5">
                        <span className="text-base" style={{ fontFamily: glyphFont }}>
                          {glyph}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-accent">
                        {misses} {misses === 1 ? "miss" : "misses"}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${Math.max(15, Math.round((misses / maxMiss) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-faint leading-relaxed">
                No missed letters yet in <b>{mode.toUpperCase()}</b>. Any letter you miss or mistype
                will appear here for targeted drills.
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isPlaying || (sortedWeak.length === 0 && stageId === "weak-keys")}
          onClick={onSelectWeakDrill}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-contrast text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <LuSparkles size={14} />
          {isPlaying
            ? "Playing Wave..."
            : sortedWeak.length > 0
              ? `Drill ${sortedWeak.length} Weak Letters`
              : "Warm Up Foundation Drill"}
        </button>
      </div>
    </aside>
  );
}
