"use client";

import { useEffect, useMemo, useState } from "react";
import { LuFlame, LuGauge, LuListChecks, LuTrophy } from "react-icons/lu";
import { getMistakeHeatmap, getStreak, loadHistory } from "@/lib/storage";
import AdSlot from "@/components/ads/AdSlot";
import type { TestHistoryEntry } from "@/lib/types";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function HistoryPage() {
  const [history, setHistory] = useState<TestHistoryEntry[]>([]);
  const [streak, setStreak] = useState({ current: 0, best: 0, lastDate: null as string | null });

  useEffect(() => {
    // One-time read of localStorage, unavailable during SSR — see the same
    // justification in ThemeProvider.tsx.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory(loadHistory());
    setStreak(getStreak());
  }, []);

  const heatmap = useMemo(() => getMistakeHeatmap(history), [history]);
  const topMistakes = useMemo(
    () => Object.entries(heatmap).sort((a, b) => b[1] - a[1]).slice(0, 12),
    [heatmap]
  );

  const bestWpm = useMemo(
    () => history.reduce((max, h) => Math.max(max, h.wpm), 0),
    [history]
  );
  const avgAccuracy = useMemo(() => {
    if (history.length === 0) return 0;
    return Math.round(history.reduce((sum, h) => sum + h.accuracy, 0) / history.length);
  }, [history]);

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <h1 className="text-2xl font-bold">Your Analytics</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Tests taken", value: history.length, icon: LuListChecks },
          { label: "Best WPM", value: bestWpm, icon: LuGauge },
          { label: "Avg. accuracy", value: `${avgAccuracy}%`, icon: LuTrophy },
          { label: "Current streak", value: `${streak.current}d`, icon: LuFlame },
        ].map((s) => (
          <div
            key={s.label}
            className="group rounded-xl border border-border bg-surface p-4 flex flex-col gap-1 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-lg hover:shadow-accent/10"
          >
            <span className="flex items-center gap-1.5 text-text-faint text-xs uppercase tracking-wider">
              <s.icon size={13} className="text-accent/70 group-hover:text-accent transition-colors" />
              {s.label}
            </span>
            <span className="text-2xl font-semibold tabular-nums">{s.value}</span>
          </div>
        ))}
      </div>

      {topMistakes.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-text-dim uppercase tracking-wider">
            Mistake Heatmap
          </h2>
          <div className="flex flex-wrap gap-2">
            {topMistakes.map(([char, count]) => {
              const intensity = Math.min(1, count / (topMistakes[0][1] || 1));
              return (
                <div
                  key={char}
                  title={`${count} mistakes`}
                  className="w-11 h-11 flex items-center justify-center rounded-lg text-lg font-medium border border-border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-danger/10"
                  style={{ backgroundColor: `color-mix(in srgb, var(--danger) ${Math.round(intensity * 60)}%, var(--surface))` }}
                >
                  {char}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-text-dim uppercase tracking-wider">Recent Tests</h2>
        {history.length === 0 ? (
          <p className="text-text-faint text-sm">No tests yet — go type something!</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-text-faint border-b border-border">
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Language</th>
                  <th className="px-4 py-2 font-medium">Mode</th>
                  <th className="px-4 py-2 font-medium">WPM</th>
                  <th className="px-4 py-2 font-medium">Accuracy</th>
                  <th className="px-4 py-2 font-medium">Level</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 25).map((h) => (
                  <tr key={h.id} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-2 text-text-dim">{formatDate(h.date)}</td>
                    <td className="px-4 py-2">{h.language === "bangla" ? h.keyboardMode : "English"}</td>
                    <td className="px-4 py-2 text-text-dim">{h.testMode}</td>
                    <td className="px-4 py-2 tabular-nums">{h.wpm}</td>
                    <td className="px-4 py-2 tabular-nums">{h.accuracy}%</td>
                    <td className="px-4 py-2 text-text-dim">{h.skillLevel ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdSlot slot="history-page" format="horizontal" />
    </div>
  );
}
