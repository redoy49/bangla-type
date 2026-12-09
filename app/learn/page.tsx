"use client";

import { useCallback, useEffect, useState } from "react";
import { LuEye, LuEyeOff, LuHeart, LuSparkles, LuStar } from "react-icons/lu";
import AlphabetArena from "@/components/arcade/AlphabetArena";
import Segmented from "@/components/ui/Segmented";
import SoundToggle from "@/components/ui/SoundToggle";
import { useTheme } from "@/components/ThemeProvider";
import {
  ARCADE_STAGES,
  type ArcadeMode,
  type ArenaSkin,
  type StageId,
} from "@/lib/arcade/curriculum";
import { MAX_HEARTS } from "@/lib/arcade/engine";
import {
  DEFAULT_ARCADE_PROGRESS,
  loadArcadeProgress,
  recordRunOutcome,
  saveArcadeProgress,
  stageStarKey,
  type ArcadeProgress,
} from "@/lib/arcade/progress";
import { preloadSoundPack, setSoundOptions } from "@/lib/sound";

const MODE_OPTIONS: { value: ArcadeMode; label: string }[] = [
  { value: "english", label: "English" },
  { value: "avro", label: "Avro" },
  { value: "bijoy", label: "Bijoy" },
];

export default function LearnPage() {
  const { theme } = useTheme();
  const isLight = theme === "light";

  const [mode, setMode] = useState<ArcadeMode>("avro");
  const [stageId, setStageId] = useState<StageId>("stage-1");
  const [progress, setProgress] = useState<ArcadeProgress>(DEFAULT_ARCADE_PROGRESS);
  const [hydrated, setHydrated] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.75);
  const [restartNonce, setRestartNonce] = useState(0);

  const [liveStats, setLiveStats] = useState({
    score: 0,
    combo: 0,
    hearts: MAX_HEARTS,
    firedCount: 0,
    targetCount: ARCADE_STAGES[0].targetCount,
    status: "ready" as "ready" | "playing" | "paused" | "won" | "lost",
  });

  useEffect(() => {
    // One-time client hydration from localStorage after SSR mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(loadArcadeProgress());
    setHydrated(true);
  }, []);

  useEffect(() => {
    setSoundOptions({ volume: soundVolume });
    if (soundEnabled) preloadSoundPack();
  }, [soundEnabled, soundVolume]);

  const skinOptions: { value: ArenaSkin; label: string }[] = [
    { value: "cosmic", label: isLight ? "Daylight Paper" : "Cosmic Orbs" },
    { value: "radar", label: "Sonar Radar" },
  ];

  const handleSkinChange = useCallback((nextSkin: ArenaSkin) => {
    setProgress((prev) => {
      const updated = { ...prev, skin: nextSkin };
      if (hydrated) saveArcadeProgress(updated);
      return updated;
    });
    setRestartNonce((n) => n + 1);
  }, [hydrated]);

  const handleToggleHints = useCallback(() => {
    setProgress((prev) => {
      const updated = { ...prev, hintsEnabled: !prev.hintsEnabled };
      if (hydrated) saveArcadeProgress(updated);
      return updated;
    });
  }, [hydrated]);

  const handleModeChange = useCallback((nextMode: ArcadeMode) => {
    setMode(nextMode);
    setLiveStats({
      score: 0,
      combo: 0,
      hearts: MAX_HEARTS,
      firedCount: 0,
      targetCount: ARCADE_STAGES.find((s) => s.id === stageId)?.targetCount ?? 16,
      status: "ready",
    });
    setRestartNonce((n) => n + 1);
  }, [stageId]);

  const handleStageSelect = useCallback((nextStage: StageId) => {
    setStageId(nextStage);
    setLiveStats({
      score: 0,
      combo: 0,
      hearts: MAX_HEARTS,
      firedCount: 0,
      targetCount: ARCADE_STAGES.find((s) => s.id === nextStage)?.targetCount ?? 16,
      status: "ready",
    });
    setRestartNonce((n) => n + 1);
  }, []);

  const handleRunComplete = useCallback(
    (outcome: {
      score: number;
      maxCombo: number;
      stars: 1 | 2 | 3;
      cleared: boolean;
      sessionMisses: Record<string, number>;
    }) => {
      setProgress((prev) =>
        recordRunOutcome(prev, {
          mode,
          stageId,
          ...outcome,
        })
      );
    },
    [mode, stageId]
  );

  const currentIndex = ARCADE_STAGES.findIndex((s) => s.id === stageId);
  const hasNextStage = currentIndex >= 0 && currentIndex < ARCADE_STAGES.length - 1;

  const handleNextStage = useCallback(() => {
    if (!hasNextStage) return;
    handleStageSelect(ARCADE_STAGES[currentIndex + 1].id);
  }, [currentIndex, handleStageSelect, hasNextStage]);

  const handleRestart = useCallback(() => {
    setLiveStats((prev) => ({
      ...prev,
      score: 0,
      combo: 0,
      hearts: MAX_HEARTS,
      firedCount: 0,
      status: "ready",
    }));
    setRestartNonce((n) => n + 1);
  }, []);

  const modeWeakMisses = progress.weakMisses[mode] ?? {};
  const hasWeakKeys = Object.values(modeWeakMisses).some((n) => n > 0);
  const modeHighScore = progress.highScores[mode] ?? 0;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-3 flex flex-col gap-2.5">
      {/* Slim Hardware Top Control Bar */}
      <div className="rounded-2xl border border-border bg-surface px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            groupId="learnMode"
            options={MODE_OPTIONS}
            value={mode}
            disabled={liveStats.status === "playing"}
            onChange={handleModeChange}
          />
          <Segmented
            groupId="learnSkin"
            options={skinOptions}
            value={progress.skin}
            onChange={handleSkinChange}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleHints}
            aria-pressed={progress.hintsEnabled}
            className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              progress.hintsEnabled
                ? "border-accent bg-surface-2 text-accent"
                : "border-border bg-bg text-text-dim hover:text-text"
            }`}
          >
            {progress.hintsEnabled ? <LuEye size={14} /> : <LuEyeOff size={14} />}
            <span>{progress.hintsEnabled ? "Hints ON" : "Hints OFF"}</span>
          </button>

          <SoundToggle
            enabled={soundEnabled}
            volume={soundVolume}
            onToggle={() => setSoundEnabled((v) => !v)}
            onVolumeChange={setSoundVolume}
          />
        </div>
      </div>

      {/* Stage Ribbon + Live Score & Hearts HUD */}
      <div className="border-b border-border pb-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {ARCADE_STAGES.map((st) => {
            const active = stageId === st.id;
            const stars = progress.stageStars[stageStarKey(mode, st.id)] ?? 0;
            return (
              <button
                key={st.id}
                type="button"
                disabled={liveStats.status === "playing" && !active}
                onClick={() => handleStageSelect(st.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                  active
                    ? "border-accent bg-accent text-accent-contrast font-semibold"
                    : "border-border bg-surface text-text-dim hover:text-text"
                } ${liveStats.status === "playing" && !active ? "opacity-45 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <span className={`font-mono text-[10px] ${active ? "text-accent-contrast" : "text-accent"}`}>{st.number}</span>
                <span>{st.title}</span>
                {stars > 0 && (
                  <span className={`inline-flex items-center gap-0.5 ${active ? "text-accent-contrast" : "text-accent"}`} aria-label={`${stars} stars`}>
                    <LuStar size={10} className={active ? "fill-accent-contrast" : "fill-accent"} />
                    <span className="font-mono text-[10px]">{stars}</span>
                  </span>
                )}
              </button>
            );
          })}

          {hasWeakKeys && (
            <button
              type="button"
              disabled={liveStats.status === "playing"}
              onClick={() => handleStageSelect("weak-keys")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs transition-colors ${
                stageId === "weak-keys"
                  ? "border-accent bg-accent text-accent-contrast font-semibold"
                  : "border-accent bg-surface text-accent hover:bg-surface-2"
              } ${liveStats.status === "playing" ? "opacity-45 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <LuSparkles size={11} />
              <span>Weak Drill</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 ml-auto">
          <div className="hidden sm:block text-right">
            <span className="font-mono text-[10px] text-text-faint uppercase mr-1.5">Best</span>
            <span className="font-mono text-xs font-semibold text-text-dim tabular-nums">
              {modeHighScore}
            </span>
          </div>

          <div className="text-right">
            <span className="font-mono text-[10px] text-text-faint uppercase mr-1.5">Wave</span>
            <span className="font-mono text-xs font-semibold text-text tabular-nums">
              {liveStats.firedCount}
              {stageId === "stage-6" ? "" : ` / ${liveStats.targetCount}`}
            </span>
          </div>

          <div className="text-right">
            <span className="font-mono text-[10px] text-text-faint uppercase mr-1.5">Score</span>
            <span className="font-mono text-base font-bold text-text tabular-nums">
              {liveStats.score}
            </span>
          </div>

          <span
            className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md border tabular-nums ${
              liveStats.combo >= 3
                ? "border-accent bg-accent text-accent-contrast"
                : "border-border bg-surface text-text-dim"
            }`}
          >
            x{liveStats.combo}
          </span>

          <div className="flex items-center gap-0.5" aria-label={`${liveStats.hearts} of ${MAX_HEARTS} hearts`}>
            {Array.from({ length: MAX_HEARTS }, (_, i) => (
              <LuHeart
                key={i}
                size={15}
                className={
                  i < liveStats.hearts
                    ? "fill-accent text-accent"
                    : "text-text-faint opacity-25"
                }
              />
            ))}
          </div>
        </div>
      </div>

      {/* Main 70/30 Split Arena & Coach Sidebar */}
      <AlphabetArena
        key={`${mode}-${stageId}-${progress.skin}-${restartNonce}`}
        mode={mode}
        stageId={stageId}
        skin={progress.skin}
        hintsEnabled={progress.hintsEnabled}
        soundEnabled={soundEnabled}
        weakMisses={modeWeakMisses}
        hasNextStage={hasNextStage}
        onRunComplete={handleRunComplete}
        onSelectWeakDrill={() => handleStageSelect("weak-keys")}
        onNextStage={handleNextStage}
        onRestart={handleRestart}
        onStatsTick={setLiveStats}
      />
    </div>
  );
}
