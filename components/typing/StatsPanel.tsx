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

  const isGovtExam = settings.testMode === "passage";
  const targetWpm = settings.language === "english" ? 30 : 25;
  const onTarget = stats.wpm >= targetWpm && stats.accuracy >= 95;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-baseline gap-7 font-mono tabular-nums">
        {showTimer && (
          <span className="text-[26px] font-bold text-accent">{formatSec(remaining)}</span>
        )}
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-[26px] font-bold text-accent">{stats.wpm}</span>
          <span className="text-[13px] font-medium uppercase tracking-wider text-text-dim">WPM</span>
        </span>
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-[26px] font-bold text-text">{stats.accuracy}%</span>
          <span className="text-[13px] font-medium uppercase tracking-wider text-text-dim">ACC</span>
        </span>
      </div>
      {isGovtExam ? (
        <span
          className={`font-mono text-[13px] tabular-nums ${
            running && onTarget ? "text-accent font-semibold" : "text-text-dim"
          }`}
        >
          Target: ≥{targetWpm} WPM · ≥95% ACC
        </span>
      ) : ghostWpm && ghostWpm > 0 ? (
        <span className="font-mono text-[13px] text-text-faint tabular-nums">
          Ghost PB: {ghostWpm} WPM
        </span>
      ) : null}
    </div>
  );
}
