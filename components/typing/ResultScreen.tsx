"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  LuCheck,
  LuDownload,
  LuEye,
  LuRotateCcw,
  LuSend,
  LuShare2,
  LuShieldCheck,
  LuTarget,
  LuTrophy,
  LuX,
} from "react-icons/lu";
import { useCountUp } from "@/hooks/useCountUp";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FinalResult } from "@/lib/engines/coreEngine";
import { normalizeText } from "@/lib/engines/graphemeEngine";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import type { TestSettings } from "@/lib/types";

interface ResultScreenProps {
  result: FinalResult;
  settings: TestSettings;
  isPersonalBest: boolean;
  targetWords: string[];
  typedWords: string[];
  currentTyped: string;
  sessionToken: string | null;
  keystrokeDeltas: number[];
  onRestart: () => void;
  onPracticeWeak?: () => void;
}

const NICKNAME_KEY = "banglatype:nickname";

interface TelemetryPoint {
  sec: string;
  wpm: number;
  raw: number;
  errors: number;
}

function TelemetryTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload?: TelemetryPoint }>;
  label?: string;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-mono tabular-nums">
      <div className="text-text-faint mb-1">{label}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-text-dim">WPM</span>
        <span className="font-bold text-accent">{point.wpm}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-text-dim">Raw</span>
        <span className="text-text">{point.raw}</span>
      </div>
      {point.errors > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-text-dim">Errors</span>
          <span className="font-semibold text-danger">{point.errors}</span>
        </div>
      )}
    </div>
  );
}

function DualTelemetryChart({
  wpmSamples,
  rawSamples,
  errorSamples,
}: {
  wpmSamples: number[];
  rawSamples: number[];
  errorSamples: number[];
}) {
  const data = useMemo<TelemetryPoint[]>(() => {
    if (wpmSamples.length < 2) return [];
    return wpmSamples.map((wpm, i) => {
      const prevErr = i > 0 ? (errorSamples[i - 1] ?? 0) : 0;
      const curErr = errorSamples[i] ?? 0;
      return {
        sec: `${i + 1}s`,
        wpm,
        raw: rawSamples[i] ?? wpm,
        errors: Math.max(0, curErr - prevErr),
      };
    });
  }, [wpmSamples, rawSamples, errorSamples]);

  if (data.length < 2) return null;

  return (
    <div className="isolated-widget w-full h-44 pt-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="sec"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--text-faint)", fontSize: 11, fontFamily: "var(--font-mono)" }}
            minTickGap={24}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--text-faint)", fontSize: 11, fontFamily: "var(--font-mono)" }}
            width={40}
          />
          <Tooltip content={<TelemetryTooltip />} />
          <Area
            type="monotone"
            dataKey="raw"
            stroke="var(--text-faint)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="transparent"
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="wpm"
            stroke="var(--accent)"
            strokeWidth={2.2}
            fill="var(--accent)"
            fillOpacity={0.12}
            isAnimationActive={false}
            dot={(props) => {
              const { cx, cy, payload } = props as {
                cx?: number;
                cy?: number;
                payload?: TelemetryPoint;
              };
              if (!payload || payload.errors <= 0 || cx === undefined || cy === undefined) {
                return <g key={`empty-${props.index}`} />;
              }
              return (
                <circle
                  key={`err-${props.index}`}
                  cx={cx}
                  cy={cy}
                  r={3.5}
                  fill="var(--danger)"
                  stroke="var(--bg)"
                  strokeWidth={1.5}
                />
              );
            }}
            activeDot={{ r: 4, fill: "var(--accent)", stroke: "var(--bg)", strokeWidth: 1.5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function ResultScreen({
  result,
  settings,
  isPersonalBest,
  targetWords,
  typedWords,
  currentTyped,
  sessionToken,
  keystrokeDeltas,
  onRestart,
  onPracticeWeak,
}: ResultScreenProps) {
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [nickname, setNickname] = useState("");
  const [submitState, setSubmitState] = useState<
    { status: "idle" } | { status: "submitting" } | { status: "done"; rank: number } | { status: "error"; message: string }
  >({ status: "idle" });

  const replayDialogId = useId();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      void import("invokers-polyfill");
    }
    const saved = localStorage.getItem(NICKNAME_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setNickname(saved);
  }, []);

  const totalChars = result.correctChars + result.incorrectChars + result.extraChars;
  const skillScore = useMemo(
    () =>
      calculateSkillScore({
        wpm: result.wpm,
        accuracy: result.accuracy,
        consistency: result.consistency,
        backspaces: result.backspaces,
        totalChars,
      }),
    [result, totalChars]
  );
  const skillLevel = getSkillLevel(skillScore);

  const animWpm = useCountUp(result.wpm, { delayMs: 0 });
  const animAccuracy = useCountUp(result.accuracy, { decimals: 2, delayMs: 50 });
  const animConsistency = useCountUp(result.consistency, { delayMs: 100 });
  const animRawWpm = useCountUp(result.rawWpm, { delayMs: 150 });
  const animCpm = useCountUp(result.cpm, { delayMs: 200 });
  const animBackspaces = useCountUp(result.backspaces, { delayMs: 250 });
  const animSkillScore = useCountUp(skillScore, { delayMs: 320, durationMs: 750 });

  const weakChars = useMemo(
    () =>
      Object.entries(result.mistakeMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [result.mistakeMap]
  );

  const allTypedList = useMemo(
    () => (currentTyped ? [...typedWords, currentTyped] : typedWords),
    [typedWords, currentTyped]
  );

  const isExamEval = settings.testMode === "passage" || settings.duration >= 180;
  const targetWpm = settings.language === "english" ? 30 : 25;
  const examPassed = result.wpm >= targetWpm && result.accuracy >= 95;

  const canSubmitLeaderboard =
    Boolean(sessionToken) &&
    (settings.testMode === "time" || settings.testMode === "daily" || settings.testMode === "passage");

  const shareText = `I typed ${result.wpm} WPM at ${result.accuracy}% accuracy on BanglaType (${settings.language === "bangla" ? settings.keyboardMode : "English"} mode) — ${skillLevel}`;

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // user cancelled share sheet
    }
  }

  async function handleDownloadPng() {
    setExporting(true);
    try {
      const { exportScorecardPng } = await import("@/lib/scorecardPng");
      await exportScorecardPng({
        result,
        settings,
        skillScore,
        skillLevel,
        nickname: nickname.trim() || undefined,
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleLeaderboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionToken || nickname.trim().length < 2) return;
    localStorage.setItem(NICKNAME_KEY, nickname.trim());
    setSubmitState({ status: "submitting" });

    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: nickname.trim(),
          sessionToken,
          targetWords,
          typedText: allTypedList.join(" "),
          keystrokeDeltas,
          wpmSamples: result.wpmSamples,
          backspaces: result.backspaces,
        }),
      });
      const data = (await res.json()) as { rank?: number; error?: string };
      if (!res.ok) {
        setSubmitState({ status: "error", message: data.error ?? "Submission failed." });
        return;
      }
      setSubmitState({ status: "done", rank: data.rank ?? 1 });
    } catch {
      setSubmitState({ status: "error", message: "Network error while submitting." });
    }
  }

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col">
        {/* Swiss 4-column primary stat strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-border">
          <div className="py-5 pr-5 border-b sm:border-b-0 border-r border-border flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">WPM</span>
              {isPersonalBest && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-accent-contrast bg-accent px-1.5 py-0.5 rounded">
                  Best
                </span>
              )}
            </div>
            <span className="font-mono text-3xl font-bold text-accent tabular-nums">{animWpm}</span>
          </div>

          <div className="p-5 border-b sm:border-b-0 sm:border-r border-border flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Accuracy</span>
            <span className="font-mono text-3xl font-bold text-text tabular-nums">{animAccuracy}%</span>
          </div>

          <div className="py-5 pr-5 sm:px-5 border-r border-border flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Consistency</span>
            <span className="font-mono text-3xl font-bold text-text tabular-nums">{animConsistency}%</span>
          </div>

          <div className="py-5 pl-5 flex flex-col gap-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Skill Score</span>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-mono text-3xl font-bold text-accent tabular-nums">{animSkillScore}</span>
              <span className="inline-flex items-center gap-1 text-xs text-text-dim">
                <LuTrophy size={12} className="text-accent" />
                {skillLevel}
              </span>
            </div>
          </div>
        </div>

        {/* Secondary telemetry + Dual-Curve WPM/Error Area Chart */}
        <div className="py-4 border-b border-border flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 font-mono text-text-dim tabular-nums">
              <span>
                Raw <strong className="text-text">{animRawWpm}</strong>
              </span>
              <span>
                CPM <strong className="text-text">{animCpm}</strong>
              </span>
              <span>
                Backspaces <strong className="text-text">{animBackspaces}</strong>
              </span>
              {isExamEval && (
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                    examPassed
                      ? "border-emerald-500 bg-surface-2 text-emerald-400"
                      : "border-danger bg-surface-2 text-danger"
                  }`}
                >
                  Govt Exam: {examPassed ? `PASS (≥${targetWpm} WPM & ≥95%)` : `Needs ≥${targetWpm} WPM & ≥95%`}
                </span>
              )}
            </div>
            {result.wpmSamples.length >= 2 && (
              <div className="flex items-center gap-4 font-mono text-[11px] text-text-faint">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-accent inline-block" />
                  WPM
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 border-t border-dashed border-text-faint inline-block" />
                  Raw
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-danger inline-block" />
                  Error
                </span>
              </div>
            )}
          </div>
          <DualTelemetryChart
            wpmSamples={result.wpmSamples}
            rawSamples={result.rawWpmSamples}
            errorSamples={result.errorSamples}
          />
        </div>

        {/* Bottom action, weak-keys, PNG export & Mistake Replay dock */}
        <div className="py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {weakChars.length > 0 ? (
              <>
                <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint mr-1">
                  Mistakes
                </span>
                {weakChars.map(([ch, count]) => (
                  <span
                    key={ch}
                    title={`${count} mistakes`}
                    className="inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-lg bg-surface-2 border border-danger text-text text-base"
                    style={{
                      fontFamily:
                        settings.language === "bangla" ? "var(--font-bangla)" : "var(--font-mono)",
                    }}
                  >
                    {ch}
                  </span>
                ))}
              </>
            ) : (
              <span className="text-xs text-text-dim">Clean run — zero character mistakes.</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-accent text-accent-contrast text-sm font-semibold transition-colors duration-150 hover:bg-accent-hover cursor-pointer"
            >
              <LuRotateCcw size={15} />
              Restart <span className="opacity-75 font-normal">(Esc)</span>
            </button>
            {onPracticeWeak && weakChars.length > 0 && (
              <button
                type="button"
                onClick={onPracticeWeak}
                className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent cursor-pointer"
              >
                <LuTarget size={15} className="text-accent" />
                Practice weak
              </button>
            )}
            <button
              type="button"
              {...({ commandfor: replayDialogId, command: "show-modal" } as Record<string, string>)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent cursor-pointer"
            >
              <LuEye size={15} />
              Review words
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadPng}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent cursor-pointer disabled:opacity-50"
            >
              <LuDownload size={15} />
              {exporting ? "Saving…" : "PNG Card"}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent cursor-pointer"
            >
              {copied ? <LuCheck size={15} /> : <LuShare2 size={15} />}
              {copied ? "Copied!" : "Share"}
            </button>
          </div>
        </div>
      </div>

      {/* Zero-Login Anti-Cheat Verified Leaderboard Submission Bar */}
      {canSubmitLeaderboard && (
        <div className="border-t border-border pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-text-dim">
            <LuShieldCheck size={15} className="text-accent shrink-0" />
            <span>
              {settings.testMode === "daily"
                ? `Submit verified ${result.wpm} WPM (${result.accuracy}%) to Today's Daily Leaderboard`
                : `Submit verified ${result.wpm} WPM (${result.accuracy}%) to Global Leaderboard`}
            </span>
          </div>

          {submitState.status === "done" ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-accent bg-surface-2 border border-accent px-3 py-1.5 rounded-full">
              <LuCheck size={13} />
              Ranked #{submitState.rank} on Leaderboard
            </span>
          ) : (
            <form onSubmit={handleLeaderboardSubmit} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                aria-label="Your name for leaderboard"
                placeholder="Your name (e.g. Tanvir)"
                className="px-3 py-1.5 rounded-lg bg-surface border border-border text-sm text-text outline-none focus:border-accent w-44"
              />
              <button
                type="submit"
                disabled={submitState.status === "submitting" || nickname.trim().length < 2}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-semibold hover:bg-accent-hover transition-colors disabled:opacity-50 cursor-pointer"
              >
                <LuSend size={13} />
                {submitState.status === "submitting" ? "Verifying…" : "Submit Score"}
              </button>
              {submitState.status === "error" && (
                <span className="text-xs text-danger">{submitState.message}</span>
              )}
            </form>
          )}
        </div>
      )}

      {/* Declarative Mistake Word Replay <dialog> */}
      <dialog
        id={replayDialogId}
        className="mwg-dialog m-auto w-[min(680px,92vw)] rounded-2xl border border-border bg-surface text-text p-0"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-mono text-xs uppercase tracking-wider text-text-dim">
            Passage Word-by-Word Review
          </h3>
          <button
            type="button"
            {...({ commandfor: replayDialogId, command: "close" } as Record<string, string>)}
            aria-label="Close review"
            className="p-1.5 rounded-lg text-text-dim hover:bg-surface-2 hover:text-text cursor-pointer"
          >
            <LuX size={16} />
          </button>
        </div>
        <div
          className="p-5 max-h-[60vh] overflow-y-auto flex flex-wrap gap-2.5 text-lg leading-relaxed"
          style={{
            fontFamily:
              settings.language === "bangla" ? "var(--font-bangla)" : "var(--font-mono)",
          }}
        >
          {allTypedList.map((typed, idx) => {
            const target = targetWords[idx] ?? "";
            const isOk = normalizeText(typed) === normalizeText(target);
            return (
              <span
                key={idx}
                className={`px-2 py-0.5 rounded-md border text-sm ${
                  isOk
                    ? "border-border bg-surface-2 text-text"
                    : "border-danger bg-surface-2 text-text"
                }`}
              >
                {isOk ? (
                  typed
                ) : (
                  <span>
                    <span className="text-danger line-through mr-1.5">{typed}</span>
                    <span className="text-emerald-400">{target}</span>
                  </span>
                )}
              </span>
            );
          })}
        </div>
      </dialog>
    </motion.div>
  );
}
