import type { LiveStats } from "@/lib/engines/coreEngine";
import type { TestSettings } from "@/lib/types";

interface StatsPanelProps {
  stats: LiveStats;
  settings: TestSettings;
  running: boolean;
}

function timeRemaining(elapsedMs: number, durationSec: number): number {
  return Math.max(0, durationSec - Math.floor(elapsedMs / 1000));
}

export default function StatsPanel({ stats, settings, running }: StatsPanelProps) {
  return (
    <div className="flex items-center gap-8 text-amber-400 font-mono text-lg h-8">
      {settings.testMode === "time" && (
        <span className="tabular-nums">
          {running ? timeRemaining(stats.elapsedMs, settings.duration) : settings.duration}s
        </span>
      )}
      <span className="tabular-nums">{stats.wpm} wpm</span>
      <span className="tabular-nums text-neutral-400">{stats.accuracy}% acc</span>
    </div>
  );
}
