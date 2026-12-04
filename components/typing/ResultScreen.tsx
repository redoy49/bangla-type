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
import PointerFlashlight from "@/components/ui/PointerFlashlight";
import { useCountUp } from "@/hooks/useCountUp";
import type { FinalResult } from "@/lib/engines/coreEngine";
import { normalizeText } from "@/lib/engines/graphemeEngine";
import { resolveTypingFontFamily } from "@/lib/fonts";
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

function DualTelemetryChart({
  wpmSamples,
  rawSamples,
  errorSamples,
}: {
  wpmSamples: number[];
  rawSamples: number[];
  errorSamples: number[];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (wpmSamples.length < 2) return null;

  const width = 260;
  const height = 56;
  const max = Math.max(...wpmSamples, ...rawSamples, 10);
  const min = Math.min(...wpmSamples, ...rawSamples, 0);
  const span = Math.max(1, max - min);

  const toPoints = (arr: number[]) =>
    arr
      .map((v, i) => {
        const x = (i / (arr.length - 1)) * (width - 12) + 6;
        const y = height - 6 - ((v - min) / span) * (height - 12);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  // Detect intervals where error count increased
  const errMarkers = wpmSamples
    .map((v, i) => {
      const prevErr = i > 0 ? (errorSamples[i - 1] ?? 0) : 0;
      const curErr = errorSamples[i] ?? 0;
      if (curErr <= prevErr) return null;
      const x = (i / (wpmSamples.length - 1)) * (width - 12) + 6;
      const y = height - 6 - ((v - min) / span) * (height - 12);
      return { i, x, y };
    })
    .filter(Boolean) as Array<{ i: number; x: number; y: number }>;

  return (
    <div className="isolated-widget flex items-center gap-3">
      {hoverIdx !== null && (
        <span className="font-mono text-[11px] text-text-dim tabular-nums">
          {wpmSamples[hoverIdx]} wpm · {rawSamples[hoverIdx] ?? wpmSamples[hoverIdx]} raw
        </span>
      )}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="shrink-0 cursor-crosshair"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          setHoverIdx(Math.round(ratio * (wpmSamples.length - 1)));
        }}
        onPointerLeave={() => setHoverIdx(null)}
      >
        {rawSamples.length === wpmSamples.length && (
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            className="text-text-faint"
            points={toPoints(rawSamples)}
          />
        )}
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-accent"
          points={toPoints(wpmSamples)}
        />
        {errMarkers.map((m) => (
          <circle key={m.i} cx={m.x} cy={m.y} r="2.8" className="fill-danger" />
        ))}
      </svg>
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
  const examPassed = result.wpm >= 25 && result.accuracy >= 95;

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
      className="flex flex-col gap-4"
    >
      <PointerFlashlight>
        <div className="border-gradient-1px rounded-[11px] bg-surface overflow-hidden flex flex-col">
          {/* Swiss 4-column primary stat strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-border">
            <div className="p-5 border-b sm:border-b-0 border-r border-border flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">WPM</span>
                {isPersonalBest && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-accent bg-accent/15 px-1.5 py-0.5 rounded">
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

            <div className="p-5 border-r border-border flex flex-col gap-1">
              <span className="font-mono text-[11px] uppercase tracking-wider text-text-faint">Consistency</span>
              <span className="font-mono text-3xl font-bold text-text tabular-nums">{animConsistency}%</span>
            </div>

            <div className="p-5 flex flex-col gap-1">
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

          {/* Secondary telemetry + Dual-Curve WPM/Error Chart */}
          <div className="px-5 py-3.5 border-b border-border/70 bg-bg/35 flex flex-wrap items-center justify-between gap-4 text-xs">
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
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                      : "border-danger/40 bg-danger/10 text-danger"
                  }`}
                >
                  Govt Exam: {examPassed ? "PASS (≥25 WPM & ≥95%)" : "Needs ≥25 WPM & ≥95%"}
                </span>
              )}
            </div>
            <DualTelemetryChart
              wpmSamples={result.wpmSamples}
              rawSamples={result.rawWpmSamples}
              errorSamples={result.errorSamples}
            />
          </div>

          {/* Bottom action, weak-keys, PNG export & Mistake Replay dock */}
          <div className="p-5 flex flex-wrap items-center justify-between gap-4">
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
                      className="inline-flex items-center justify-center min-w-8 h-8 px-2 rounded-lg bg-danger/10 border border-danger/35 text-text text-base"
                      style={{
                        fontFamily: resolveTypingFontFamily(
                          settings.language,
                          settings.banglaFont,
                          settings.englishFont
                        ),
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
                  className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface-2 border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent/40 cursor-pointer"
                >
                  <LuTarget size={15} className="text-accent" />
                  Practice weak
                </button>
              )}
              <button
                type="button"
                {...({ commandfor: replayDialogId, command: "show-modal" } as Record<string, string>)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-2 border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent/40 cursor-pointer"
              >
                <LuEye size={15} />
                Review words
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPng}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-2 border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent/40 cursor-pointer disabled:opacity-50"
              >
                <LuDownload size={15} />
                {exporting ? "Saving…" : "PNG Card"}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-2 border border-border text-text text-sm font-medium transition-colors duration-150 hover:border-accent/40 cursor-pointer"
              >
                {copied ? <LuCheck size={15} /> : <LuShare2 size={15} />}
                {copied ? "Copied!" : "Share"}
              </button>
            </div>
          </div>
        </div>
      </PointerFlashlight>

      {/* Zero-Login Anti-Cheat Verified Leaderboard Submission Bar */}
      {canSubmitLeaderboard && (
        <div className="tray-recessed">
          <div className="border-gradient-1px rounded-[11px] bg-surface px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-text-dim">
              <LuShieldCheck size={15} className="text-accent shrink-0" />
              <span>
                {settings.testMode === "daily"
                  ? "Submit verified score to Today's Daily Challenge Leaderboard"
                  : "Submit verified score to Global Leaderboard (no login required)"}
              </span>
            </div>

            {submitState.status === "done" ? (
              <span className="font-mono text-xs font-semibold text-accent bg-accent/15 border border-accent/35 px-3 py-1.5 rounded-full">
                ✓ Ranked #{submitState.rank} on Leaderboard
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
                  placeholder="Enter nickname..."
                  className="px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-sm text-text outline-none focus:border-accent w-44"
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
        </div>
      )}

      {/* Declarative Mistake Word Replay <dialog> */}
      <dialog
        id={replayDialogId}
        className="mwg-dialog m-auto w-[min(680px,92vw)] rounded-2xl border border-border bg-surface text-text p-0 shadow-2xl"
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
            fontFamily: resolveTypingFontFamily(
              settings.language,
              settings.banglaFont,
              settings.englishFont
            ),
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
                    ? "border-border/60 bg-surface-2/40 text-text"
                    : "border-danger/45 bg-danger/10 text-text"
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
