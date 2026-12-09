import type { LiveStats } from "@/lib/engines/coreEngine";
import type { TestSettings } from "@/lib/types";

interface StatsPanelProps {
  stats: LiveStats;
  settings: TestSettings;
  running: boolean;
  ghostWpm?: number | null;
}

function timeRemaining(elapsedMs: number, durationSec: number): number {
  return Math.max(0, durationSec - Math.floor(elapsedMs / 1000));
}

function formatSec(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function StatsPanel({ stats, settings, running, ghostWpm }: StatsPanelProps) {
  const showTimer =
    settings.testMode === "time" ||
    settings.testMode === "passage" ||
    settings.testMode === "daily";

  const remaining = running
    ? timeRemaining(stats.elapsedMs, settings.duration)
    : settings.duration;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-baseline gap-7 font-mono tabular-nums">
        {showTimer && (
          <span className="text-2xl font-bold text-accent">{formatSec(remaining)}</span>
        )}
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-2xl font-bold text-accent">{stats.wpm}</span>
          <span className="text-xs font-medium uppercase tracking-wider text-text-dim">WPM</span>
        </span>
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-2xl font-bold text-text">{stats.accuracy}%</span>
          <span className="text-xs font-medium uppercase tracking-wider text-text-dim">ACC</span>
        </span>
      </div>
      {ghostWpm && ghostWpm > 0 ? (
        <span className="font-mono text-xs text-text-faint tabular-nums">
          Ghost PB: {ghostWpm} WPM
        </span>
      ) : null}
    </div>
  );
}
