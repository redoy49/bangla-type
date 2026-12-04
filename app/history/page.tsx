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
    <div className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
      <h1 className="text-xl font-bold tracking-tight">Analytics</h1>

      {/* 4-Column Swiss Stat Strip inside Recessed Tray */}
      <div className="tray-recessed">
        <div className="border-gradient-1px rounded-[11px] bg-surface overflow-hidden grid grid-cols-2 sm:grid-cols-4">
          {[
            { label: "Tests taken", value: history.length, icon: LuListChecks },
            { label: "Best WPM", value: bestWpm, icon: LuGauge, accent: true },
            { label: "Avg. accuracy", value: `${avgAccuracy}%`, icon: LuTrophy },
            { label: "Current streak", value: `${streak.current}d`, icon: LuFlame },
          ].map((s, idx) => (
            <div
              key={s.label}
              className={`p-5 flex flex-col gap-1 ${
                idx < 2 ? "border-b sm:border-b-0" : ""
              } ${idx % 2 === 0 ? "border-r" : "sm:border-r"} ${
                idx === 3 ? "sm:border-r-0" : ""
              } border-border`}
            >
              <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-text-faint">
                <s.icon size={12} className="text-accent" />
                {s.label}
              </span>
              <span
                className={`font-mono text-2xl font-bold tabular-nums ${
                  s.accent ? "text-accent" : "text-text"
                }`}
              >
                {s.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {topMistakes.length > 0 && (
        <div className="tray-recessed">
          <div className="border-gradient-1px rounded-[11px] bg-surface p-5 flex flex-col gap-3">
            <h2 className="font-mono text-[11px] font-semibold text-text-faint uppercase tracking-wider">
              Mistake Heatmap
            </h2>
            <div className="flex flex-wrap gap-2">
              {topMistakes.map(([char, count]) => {
                const intensity = Math.min(1, count / (topMistakes[0][1] || 1));
                return (
                  <div
                    key={char}
                    title={`${count} mistakes`}
                    className="w-11 h-11 flex items-center justify-center rounded-lg text-lg font-medium border border-border"
                    style={{
                      fontFamily: "var(--font-bangla)",
                      backgroundColor: `color-mix(in srgb, var(--danger) ${Math.round(intensity * 55)}%, var(--surface-2))`,
                    }}
                  >
                    {char}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="tray-recessed">
        <div className="border-gradient-1px rounded-[11px] bg-surface overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
            <h2 className="font-mono text-[11px] font-semibold text-text-faint uppercase tracking-wider">
              Recent Tests
            </h2>
            <span className="font-mono text-[11px] text-text-faint">{history.length} total</span>
          </div>
          {history.length === 0 ? (
            <p className="p-5 text-text-faint text-sm">No tests yet — go type something!</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-text-faint border-b border-border">
                    <th className="px-5 py-2.5 font-medium">Date</th>
                    <th className="px-5 py-2.5 font-medium">Language</th>
                    <th className="px-5 py-2.5 font-medium">Mode</th>
                    <th className="px-5 py-2.5 font-medium">WPM</th>
                    <th className="px-5 py-2.5 font-medium">Accuracy</th>
                    <th className="px-5 py-2.5 font-medium">Level</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 25).map((h) => (
                    <tr key={h.id} className="border-b border-border/60 last:border-0">
                      <td className="px-5 py-2.5 text-text-dim">{formatDate(h.date)}</td>
                      <td className="px-5 py-2.5">{h.language === "bangla" ? h.keyboardMode : "English"}</td>
                      <td className="px-5 py-2.5 text-text-dim">{h.testMode}</td>
                      <td className="px-5 py-2.5 font-mono text-accent tabular-nums">{h.wpm}</td>
                      <td className="px-5 py-2.5 font-mono tabular-nums">{h.accuracy}%</td>
                      <td className="px-5 py-2.5 text-text-dim">{h.skillLevel ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <AdSlot slot="history-page" format="horizontal" />
    </div>
  );
}
