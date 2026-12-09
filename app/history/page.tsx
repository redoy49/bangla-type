"use client";

import { useEffect, useMemo, useState } from "react";
import { LuFlame, LuGauge, LuListChecks, LuTrophy } from "react-icons/lu";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AdSlot from "@/components/ads/AdSlot";
import { getMistakeHeatmap, getStreak, loadHistory } from "@/lib/storage";
import type { TestHistoryEntry } from "@/lib/types";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface HistoryChartPoint {
  label: string;
  date: string;
  wpm: number;
  accuracy: number;
  mode: string;
}

function HistoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: HistoryChartPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-mono tabular-nums">
      <div className="text-text-faint mb-1">{point.date} · {point.mode}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-text-dim">WPM</span>
        <span className="font-bold text-accent">{point.wpm}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-text-dim">Accuracy</span>
        <span className="text-text">{point.accuracy}%</span>
      </div>
    </div>
  );
}

function WpmHistoryTrend({ entries }: { entries: TestHistoryEntry[] }) {
  const recent = useMemo(() => entries.slice(0, 20).reverse(), [entries]);
  const data = useMemo<HistoryChartPoint[]>(
    () =>
      recent.map((e, i) => ({
        label: `#${i + 1}`,
        date: formatDate(e.date),
        wpm: e.wpm,
        accuracy: e.accuracy,
        mode: e.language === "bangla" ? e.keyboardMode : "English",
      })),
    [recent]
  );

  if (data.length < 2) return null;

  const max = Math.max(...recent.map((e) => e.wpm), 10);

  return (
    <div className="border-b border-border pb-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-mono text-[11px] font-semibold text-text-faint uppercase tracking-wider">
          WPM Progression
        </div>
        <div className="font-mono text-xs text-text-dim tabular-nums">
          Last {recent.length} tests · Peak <strong className="text-accent">{max} WPM</strong>
        </div>
      </div>
      <div className="w-full h-48">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--text-faint)", fontSize: 11, fontFamily: "var(--font-mono)" }}
              minTickGap={16}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--text-faint)", fontSize: 11, fontFamily: "var(--font-mono)" }}
              width={40}
            />
            <Tooltip content={<HistoryTooltip />} />
            <Area
              type="monotone"
              dataKey="wpm"
              stroke="var(--accent)"
              strokeWidth={2.2}
              fill="var(--accent)"
              fillOpacity={0.14}
              isAnimationActive={false}
              activeDot={{ r: 4, fill: "var(--accent)", stroke: "var(--bg)", strokeWidth: 1.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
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
    <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
      <h1 className="text-xl font-bold tracking-tight">Analytics</h1>

      <div className="border-y border-border grid grid-cols-2 sm:grid-cols-4">
        {[
          { label: "Tests taken", value: history.length, icon: LuListChecks },
          { label: "Best WPM", value: bestWpm, icon: LuGauge, accent: true },
          { label: "Avg. accuracy", value: `${avgAccuracy}%`, icon: LuTrophy },
          { label: "Current streak", value: `${streak.current}d`, icon: LuFlame },
        ].map((s, idx) => (
          <div
            key={s.label}
            className={`py-4 px-4 flex flex-col gap-1 ${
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

      <WpmHistoryTrend entries={history} />

      {topMistakes.length > 0 && (
        <div className="border-b border-border pb-5 flex flex-col gap-3">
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
      )}

      <div className="rounded-xl border border-border bg-surface overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <h2 id="history-table-caption" className="font-mono text-[11px] font-semibold text-text-faint uppercase tracking-wider">
            Recent Tests
          </h2>
          <span className="font-mono text-[11px] text-text-faint">{history.length} total</span>
        </div>
        {history.length === 0 ? (
          <p className="p-5 text-text-faint text-sm">No tests yet — go type something!</p>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="history-table-caption"
            className="responsive-table-wrap"
          >
            <table>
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
                  <tr key={h.id} className="border-b border-border last:border-0 text-sm">
                    <th scope="row" data-label="Date" className="px-5 py-2.5 text-left font-normal text-text-dim">
                      {formatDate(h.date)}
                    </th>
                    <td data-label="Language" className="px-5 py-2.5">
                      {h.language === "bangla" ? h.keyboardMode : "English"}
                    </td>
                    <td data-label="Mode" className="px-5 py-2.5 text-text-dim">
                      {h.testMode}
                    </td>
                    <td data-label="WPM" className="px-5 py-2.5 font-mono text-accent tabular-nums">
                      {h.wpm}
                    </td>
                    <td data-label="Accuracy" className="px-5 py-2.5 font-mono tabular-nums">
                      {h.accuracy}%
                    </td>
                    <td data-label="Level" className="px-5 py-2.5 text-text-dim">
                      {h.skillLevel ?? "—"}
                    </td>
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
