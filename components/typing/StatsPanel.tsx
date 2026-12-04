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
    <div className="flex flex-wrap items-center justify-between gap-4 h-8">
      <div className="flex items-center gap-8 text-accent font-mono text-lg tabular-nums">
        {showTimer && <span>{formatSec(remaining)}</span>}
        <span>{stats.wpm} wpm</span>
        <span className="text-text-dim">{stats.accuracy}% acc</span>
      </div>
      {ghostWpm && ghostWpm > 0 ? (
        <span className="font-mono text-xs text-text-faint tabular-nums">
          Ghost PB: {ghostWpm} wpm
        </span>
      ) : null}
    </div>
  );
}
