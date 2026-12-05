"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LuFlame, LuMedal, LuShieldCheck, LuTrophy } from "react-icons/lu";
import PointerFlashlight from "@/components/ui/PointerFlashlight";
import Segmented from "@/components/ui/Segmented";
import type { LeaderboardEntry } from "@/lib/leaderboard/store";

type BoardTab = "bijoy" | "avro" | "english" | "daily";
type BoardDuration = "15" | "30" | "60" | "180" | "300";

const BOARD_TABS: { value: BoardTab; label: string }[] = [
  { value: "bijoy", label: "Bijoy Bayanno" },
  { value: "avro", label: "Avro Phonetic" },
  { value: "english", label: "English" },
  { value: "daily", label: "Daily Challenge" },
];

const DURATIONS: { value: BoardDuration; label: string }[] = [
  { value: "15", label: "15s" },
  { value: "30", label: "30s" },
  { value: "60", label: "60s" },
  { value: "180", label: "3m" },
  { value: "300", label: "5m" },
];

export default function LeaderboardPage() {
  const [tab, setTab] = useState<BoardTab>("bijoy");
  const [duration, setDuration] = useState<BoardDuration>("30");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const params = new URLSearchParams();
    if (tab === "daily") {
      params.set("scope", "daily");
    } else {
      params.set("scope", "all");
      params.set("language", tab === "english" ? "english" : "bangla");
      params.set("keyboardMode", tab);
      params.set("duration", duration);
    }

    fetch(`/api/leaderboard?${params.toString()}`)
      .then((r) => r.json())
      .then((data: { entries?: LeaderboardEntry[] }) => {
        if (active) setEntries(data.entries ?? []);
      })
      .catch(() => {
        if (active) setEntries([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, duration]);

  const topThree = entries.slice(0, 3);

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <LuTrophy className="text-accent" size={20} />
            Leaderboard
          </h1>
          <p className="text-xs text-text-dim mt-1">
            Segmented by keyboard layout — server-verified keystroke telemetry, no login required.
          </p>
        </div>
        <Link
          href="/"
          className="px-4 py-2 rounded-full bg-accent text-accent-contrast text-xs font-semibold hover:bg-accent-hover transition-colors"
        >
          Take a test to rank
        </Link>
      </div>

      {/* Filter Command Tray */}
      <div className="tray-recessed">
        <div className="border-gradient-1px rounded-[11px] bg-surface px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <Segmented groupId="lb-tab" options={BOARD_TABS} value={tab} onChange={setTab} />
          {tab !== "daily" ? (
            <Segmented
              groupId="lb-dur"
              options={DURATIONS}
              value={duration}
              onChange={setDuration}
            />
          ) : (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-accent px-2.5 py-1 rounded-full bg-accent/10 border border-accent/25">
              <LuFlame size={13} />
              Today&apos;s Seeded Challenge
            </span>
          )}
        </div>
      </div>

      {/* Top 3 Podium Bento */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => (
            <PointerFlashlight key={entry.id}>
              <div className="border-gradient-1px rounded-[11px] bg-surface p-5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-accent">
                    <LuMedal size={14} />
                    #{idx + 1}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-text-faint font-mono">
                    <LuShieldCheck size={12} className="text-accent" />
                    {entry.keyboardMode}
                  </span>
                </div>
                <div className="text-base font-semibold text-text truncate">{entry.nickname}</div>
                <div className="flex items-baseline justify-between pt-2 border-t border-border/70">
                  <span className="font-mono text-3xl font-bold text-accent tabular-nums">
                    {entry.wpm} <span className="text-xs font-normal text-text-dim">wpm</span>
                  </span>
                  <span className="font-mono text-xs text-text-dim tabular-nums">
                    {entry.accuracy}% · {entry.skillScore} pts
                  </span>
                </div>
              </div>
            </PointerFlashlight>
          ))}
        </div>
      )}

      {/* Responsive Leaderboard Table */}
      <PointerFlashlight>
        <div className="border-gradient-1px rounded-[11px] bg-surface overflow-hidden">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="leaderboard-caption"
            className="responsive-table-wrap"
          >
            <table>
              <caption id="leaderboard-caption" className="sr-only">
                BanglaType verified typing speed leaderboard
              </caption>
              <thead>
                <tr className="text-left font-mono text-[11px] uppercase tracking-wider text-text-faint border-b border-border">
                  <th className="px-5 py-3 font-medium">Rank</th>
                  <th className="px-5 py-3 font-medium">Typist</th>
                  <th className="px-5 py-3 font-medium">Layout</th>
                  <th className="px-5 py-3 font-medium">WPM</th>
                  <th className="px-5 py-3 font-medium">Accuracy</th>
                  <th className="px-5 py-3 font-medium">Skill</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-text-dim">
                      Loading verified rankings…
                    </td>
                  </tr>
                ) : entries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-text-dim">
                      No entries yet for this filter — be the first to submit!
                    </td>
                  </tr>
                ) : (
                  entries.map((e, i) => (
                    <tr key={e.id} className="border-b border-border/60 last:border-0 text-sm">
                      <th
                        scope="row"
                        data-label="Rank"
                        className="px-5 py-3 text-left font-mono text-text-dim tabular-nums"
                      >
                        #{i + 1}
                      </th>
                      <td data-label="Typist" className="px-5 py-3 font-medium text-text">
                        <span className="inline-flex items-center gap-1.5">
                          {e.nickname}
                          {e.verified && (
                            <LuShieldCheck
                              size={13}
                              className="text-accent shrink-0"
                              title="Server-verified keystroke telemetry"
                            />
                          )}
                        </span>
                      </td>
                      <td data-label="Layout" className="px-5 py-3 text-text-dim capitalize">
                        {e.keyboardMode} ({e.duration}s)
                      </td>
                      <td
                        data-label="WPM"
                        className="px-5 py-3 font-mono font-semibold text-accent tabular-nums"
                      >
                        {e.wpm}
                      </td>
                      <td data-label="Accuracy" className="px-5 py-3 font-mono tabular-nums">
                        {e.accuracy}%
                      </td>
                      <td data-label="Skill" className="px-5 py-3 text-text-dim font-mono tabular-nums">
                        {e.skillScore} ({e.skillLevel})
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </PointerFlashlight>
    </div>
  );
}
