"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LuPause, LuPlay, LuRotateCcw } from "react-icons/lu";
import LiveKeyboardDeck from "@/components/typing/LiveKeyboardDeck";
import ArcadeSummary from "@/components/arcade/ArcadeSummary";
import BeginnerCoachSidebar from "@/components/arcade/BeginnerCoachSidebar";
import { useTheme } from "@/components/ThemeProvider";
import {
  buildStageCatalog,
  computeStageStars,
  getStageDef,
  isIgnoredModifierKey,
  type ArcadeMode,
  type ArenaSkin,
  type StageId,
} from "@/lib/arcade/curriculum";
import { renderArcadeCanvas } from "@/lib/arcade/canvasRenderer";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  MAX_HEARTS,
  advanceArcadeFrame,
  createInitialRunState,
  processArcadeKeystroke,
  selectCoachTarget,
  spawnTarget,
  stepsToBijoyEvents,
  type ArcadeRunState,
  type FallingTarget,
} from "@/lib/arcade/engine";
import {
  playArcadeHit,
  playBackspaceClick,
  playErrorTone,
  playKeyClick,
  playStageClear,
  preloadSoundPack,
  unlockSoundEngine,
} from "@/lib/sound";

interface AlphabetArenaProps {
  mode: ArcadeMode;
  stageId: StageId;
  skin: ArenaSkin;
  hintsEnabled: boolean;
  soundEnabled: boolean;
  weakMisses: Record<string, number>;
  hasNextStage: boolean;
  onRunComplete: (outcome: {
    score: number;
    maxCombo: number;
    stars: 1 | 2 | 3;
    cleared: boolean;
    sessionMisses: Record<string, number>;
  }) => void;
  onSelectWeakDrill: () => void;
  onNextStage: () => void;
  onRestart: () => void;
  onStatsTick?: (stats: {
    score: number;
    combo: number;
    hearts: number;
    firedCount: number;
    targetCount: number;
    status: ArcadeRunState["status"];
  }) => void;
}

interface HudSnapshot {
  status: ArcadeRunState["status"];
  score: number;
  combo: number;
  maxCombo: number;
  hearts: number;
  firedCount: number;
  accuracy: number;
  coachTarget: FallingTarget | null;
  sessionMisses: Record<string, number>;
  announcement: string;
}

export default function AlphabetArena({
  mode,
  stageId,
  skin,
  hintsEnabled,
  soundEnabled,
  weakMisses,
  hasNextStage,
  onRunComplete,
  onSelectWeakDrill,
  onNextStage,
  onRestart,
  onStatsTick,
}: AlphabetArenaProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  const stageDef = useMemo(() => getStageDef(stageId), [stageId]);
  const catalog = useMemo(
    () => buildStageCatalog(stageId, mode, weakMisses),
    [stageId, mode, weakMisses]
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const runRef = useRef<ArcadeRunState>(createInitialRunState(stageId, mode, skin));
  const completedReportedRef = useRef(false);
  const keyPulseTimerRef = useRef<number | null>(null);

  const [activeKeyCode, setActiveKeyCode] = useState<string | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    status: "ready",
    score: 0,
    combo: 0,
    maxCombo: 0,
    hearts: MAX_HEARTS,
    firedCount: 0,
    accuracy: 100,
    coachTarget: null,
    sessionMisses: {},
    announcement: `${stageDef.title} ready. Press Start Wave to begin.`,
  }));

  const syncHudFromRef = useCallback(
    (announcement?: string) => {
      const s = runRef.current;
      const accuracy =
        s.totalKeys > 0 ? Math.round((s.correctKeys / s.totalKeys) * 100) : 100;
      const coachTarget = selectCoachTarget(s);
      setHud((prev) => ({
        status: s.status,
        score: s.score,
        combo: s.combo,
        maxCombo: s.maxCombo,
        hearts: s.hearts,
        firedCount: s.firedCount,
        accuracy,
        coachTarget: coachTarget ? { ...coachTarget } : null,
        sessionMisses: { ...s.sessionMisses },
        announcement: announcement ?? prev.announcement,
      }));
      onStatsTick?.({
        score: s.score,
        combo: s.combo,
        hearts: s.hearts,
        firedCount: s.firedCount,
        targetCount: stageDef.targetCount,
        status: s.status,
      });

      if ((s.status === "won" || s.status === "lost") && !completedReportedRef.current) {
        completedReportedRef.current = true;
        const cleared = s.status === "won";
        const stars = computeStageStars(cleared, accuracy, s.hearts);
        if (soundEnabled && cleared) playStageClear();
        onRunComplete({
          score: s.score,
          maxCombo: s.maxCombo,
          stars,
          cleared,
          sessionMisses: { ...s.sessionMisses },
        });
      }
    },
    [onRunComplete, onStatsTick, soundEnabled, stageDef.targetCount]
  );

  const pulseKeyCode = useCallback((code: string) => {
    setActiveKeyCode(code);
    if (keyPulseTimerRef.current) window.clearTimeout(keyPulseTimerRef.current);
    keyPulseTimerRef.current = window.setTimeout(() => {
      setActiveKeyCode(null);
    }, 110);
  }, []);

  const handleStartWave = useCallback(() => {
    if (soundEnabled) {
      preloadSoundPack();
      unlockSoundEngine(false);
    }
    const next = createInitialRunState(stageId, mode, skin);
    next.status = "playing";
    spawnTarget(next, catalog);
    next.spawnTimerMs = stageDef.spawnIntervalMs * 0.72;
    runRef.current = next;
    completedReportedRef.current = false;
    syncHudFromRef(`Wave started: ${stageDef.title}.`);
    mobileInputRef.current?.focus();
  }, [catalog, mode, skin, soundEnabled, stageDef.spawnIntervalMs, stageDef.title, stageId, syncHudFromRef]);

  const handleTogglePause = useCallback(() => {
    const s = runRef.current;
    if (s.status === "playing") {
      s.status = "paused";
      syncHudFromRef("Wave paused.");
    } else if (s.status === "paused") {
      s.status = "playing";
      syncHudFromRef("Wave resumed.");
      mobileInputRef.current?.focus();
    }
  }, [syncHudFromRef]);

  // Animation & Physics Loop (RAF)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulatorMs = 0;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d") ?? null;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rootStyle = getComputedStyle(document.documentElement);
    const banglaFont =
      rootStyle.getPropertyValue("--font-bangla-solaimani").trim() ||
      `"SolaimanLipi", "Nirmala UI", sans-serif`;
    const monoFont =
      rootStyle.getPropertyValue("--font-geist-mono").trim() ||
      `"Geist Mono", "Consolas", monospace`;

    function drawFrame(now: number) {
      const dtMs = now - lastTime;
      lastTime = now;
      const s = runRef.current;

      if (s.status === "playing") {
        const res = advanceArcadeFrame(s, dtMs / 1000, catalog);
        if (res.breachedGlyphs.length > 0 && soundEnabled) {
          playErrorTone();
        }
        hudAccumulatorMs += dtMs;
        if (res.breachedGlyphs.length > 0 || res.stageCleared || res.gameOver || hudAccumulatorMs >= 140) {
          hudAccumulatorMs = 0;
          const note = res.stageCleared
            ? `Stage cleared with ${s.score} points!`
            : res.gameOver
              ? `Game over. Final score ${s.score}.`
              : res.breachedGlyphs.length > 0
                ? `Missed ${res.breachedGlyphs.join(", ")}. ${s.hearts} hearts left.`
                : undefined;
          syncHudFromRef(note);
        }
      } else if (s.status === "paused" || s.status === "ready") {
        // Slowly animate subtle ambient star/radar sweep when ready
        if (!reducedMotion && s.status === "ready") {
          s.elapsedSec += Math.min(0.05, dtMs / 1000);
        }
      }

      if (canvas && ctx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.round(ARENA_WIDTH * dpr);
        const targetH = Math.round(ARENA_HEIGHT * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderArcadeCanvas(ctx, s, {
          isLight,
          hintsEnabled,
          banglaFont: `${banglaFont}, "SolaimanLipi", "Nirmala UI", sans-serif`,
          monoFont: `${monoFont}, "Consolas", monospace`,
          reducedMotion,
        });
      }

      rafId = window.requestAnimationFrame(drawFrame);
    }

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [catalog, hintsEnabled, isLight, soundEnabled, syncHudFromRef]);

  // Physical Keyboard Listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const s = runRef.current;

      if (e.code === "Escape") {
        if (s.status === "playing" || s.status === "paused") {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (s.status === "ready" && (e.code === "Space" || e.code === "Enter")) {
        // Avoid double-triggering if user focused a specific button
        if (document.activeElement?.tagName !== "BUTTON") {
          e.preventDefault();
          handleStartWave();
        }
        return;
      }

      if (s.status !== "playing") return;
      if (isIgnoredModifierKey(e.code)) return;

      if (
        e.code === "Space" ||
        e.code === "Slash" ||
        e.code === "Quote" ||
        e.code === "Backspace"
      ) {
        e.preventDefault();
      }

      if (e.code === "Backspace") {
        if (s.lockedTargetId !== null) {
          const locked = s.targets.find((t) => t.id === s.lockedTargetId);
          if (locked) locked.stepProgress = 0;
          s.lockedTargetId = null;
          if (soundEnabled) playBackspaceClick();
          syncHudFromRef();
        }
        return;
      }

      pulseKeyCode(e.code);

      const outcome = processArcadeKeystroke(s, {
        code: e.code,
        key: e.key,
        shiftKey: e.shiftKey,
      });

      if (soundEnabled) {
        if (outcome.fired) {
          playArcadeHit(e.code, outcome.comboAfter);
        } else if (outcome.matched) {
          playKeyClick(e.code);
        } else if (outcome.missed) {
          playErrorTone();
        }
      }

      const announce = outcome.stageCleared
        ? `Stage cleared with ${s.score} points!`
        : outcome.fired && outcome.targetGlyph
          ? `Destroyed ${outcome.targetGlyph}. Score ${s.score}.`
          : undefined;
      syncHudFromRef(announce);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleStartWave, handleTogglePause, pulseKeyCode, soundEnabled, syncHudFromRef]);

  // Clear pulse timeout on unmount
  useEffect(() => {
    return () => {
      if (keyPulseTimerRef.current) window.clearTimeout(keyPulseTimerRef.current);
    };
  }, []);

  // Derive LiveKeyboardDeck props from active/next coach target
  const deckProps = useMemo(() => {
    if (!hintsEnabled || hud.status !== "playing" || !hud.coachTarget) {
      return {
        targetWord: "",
        currentTyped: "",
        romanBuffer: "",
        bijoyEvents: undefined,
      };
    }
    const t = hud.coachTarget;
    if (mode === "english") {
      return {
        targetWord: t.spec.glyph,
        currentTyped: t.spec.glyph.slice(0, t.stepProgress),
        romanBuffer: "",
        bijoyEvents: undefined,
      };
    }
    if (mode === "avro") {
      return {
        targetWord: t.spec.glyph,
        currentTyped: "",
        romanBuffer: t.spec.steps.slice(0, t.stepProgress).map((s) => s.display).join(""),
        bijoyEvents: undefined,
      };
    }
    return {
      targetWord: t.spec.glyph,
      currentTyped: "",
      romanBuffer: "",
      bijoyEvents: stepsToBijoyEvents(t.spec.steps.slice(0, t.stepProgress)),
    };
  }, [hintsEnabled, hud.coachTarget, hud.status, mode]);

  const combinedWeak = useMemo(() => {
    if (hud.status === "won" || hud.status === "lost") return weakMisses;
    const merged: Record<string, number> = { ...weakMisses };
    for (const [g, count] of Object.entries(hud.sessionMisses)) {
      if (count > 0) merged[g] = (merged[g] ?? 0) + count;
    }
    return merged;
  }, [hud.sessionMisses, hud.status, weakMisses]);

  const stars = computeStageStars(hud.status === "won", hud.accuracy, hud.hearts);
  const glyphFont = mode === "english" ? "var(--font-mono)" : "var(--font-bangla)";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-stretch">
      {/* Screen-reader wave announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {hud.announcement}
      </div>

      {/* Left 70%: Falling Alphabet Arena + Live Keyboard Deck */}
      <div className="flex flex-col gap-3 min-w-0">
        <div className="isolated-widget tray-recessed relative">
          <div
            onClick={() => {
              if (hud.status === "playing") mobileInputRef.current?.focus();
            }}
            className="border-gradient-1px relative rounded-[11px] overflow-hidden bg-bg"
          >
            <canvas
              ref={canvasRef}
              aria-label="Falling alphabet typing game arena"
              className="block w-full aspect-[960/420] select-none"
            />

            {/* Hidden input so touch/mobile users can focus and type on virtual keyboards */}
            <input
              ref={mobileInputRef}
              type="text"
              value=""
              aria-label="Type falling alphabet keys"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(e) => {
                const val = e.target.value;
                if (!val || runRef.current.status !== "playing") return;
                const lastCh = val.slice(-1);
                const outcome = processArcadeKeystroke(runRef.current, { key: lastCh });
                if (soundEnabled) {
                  if (outcome.fired) {
                    playArcadeHit(undefined, outcome.comboAfter);
                  } else if (outcome.matched) {
                    playKeyClick();
                  } else if (outcome.missed) {
                    playErrorTone();
                  }
                }
                syncHudFromRef();
              }}
              className="sr-only"
            />

            {/* Top-right Pause / Restart micro-controls inside arena */}
            {(hud.status === "playing" || hud.status === "paused") && (
              <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  aria-label={hud.status === "paused" ? "Resume game" : "Pause game"}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface/85 backdrop-blur-sm border border-border text-xs font-medium text-text hover:border-accent/50 transition-colors cursor-pointer"
                >
                  {hud.status === "paused" ? <LuPlay size={12} /> : <LuPause size={12} />}
                  <span>{hud.status === "paused" ? "Resume" : "Pause"}</span>
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  aria-label="Restart wave"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface/85 backdrop-blur-sm border border-border text-text-dim hover:text-text hover:border-accent/50 transition-colors cursor-pointer"
                >
                  <LuRotateCcw size={12} />
                </button>
              </div>
            )}

            {/* Ready / Stage Intro Overlay */}
            {hud.status === "ready" && (
              <div className="absolute inset-0 z-10 flex items-center justify-center p-4 bg-bg/65 backdrop-blur-[2px]">
                <div className="w-full max-w-md rounded-2xl border border-border bg-surface/95 p-5 shadow-2xl flex flex-col gap-3.5 text-center">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-accent font-semibold">
                      {stageDef.number > 0 ? `Stage ${stageDef.number}` : "Custom Drill"} · {mode.toUpperCase()}
                    </span>
                    <h2 className="text-xl font-bold text-text mt-0.5">{stageDef.title}</h2>
                    <p className="text-xs text-text-dim mt-0.5">{stageDef.subtitle}</p>
                  </div>

                  {/* Quick preview of stage characters */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 py-1">
                    {catalog.slice(0, 10).map((item) => (
                      <span
                        key={item.glyph}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-border bg-surface-2/80 text-xs"
                      >
                        <span className="text-base text-text" style={{ fontFamily: glyphFont }}>
                          {item.glyph}
                        </span>
                        {hintsEnabled && (
                          <span className="font-mono text-[10px] text-accent">
                            {item.hintText}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleStartWave}
                    className="mx-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-accent hover:bg-accent-hover text-accent-contrast text-sm font-semibold shadow-lg shadow-accent/25 transition-colors cursor-pointer"
                  >
                    <LuPlay size={15} />
                    Start Wave
                  </button>
                  <p className="font-mono text-[10px] text-text-faint">
                    Press Space or Enter to start · Esc to pause
                  </p>
                </div>
              </div>
            )}

            {/* Paused Overlay */}
            {hud.status === "paused" && (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-bg/75 backdrop-blur-sm">
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xl text-center flex flex-col gap-3 min-w-60">
                  <h2 className="text-lg font-bold text-text">Wave Paused</h2>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent hover:bg-accent-hover text-accent-contrast text-xs font-semibold cursor-pointer"
                    >
                      <LuPlay size={13} />
                      Resume (Esc)
                    </button>
                    <button
                      type="button"
                      onClick={onRestart}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-2 border border-border text-xs font-medium text-text hover:border-accent/50 cursor-pointer"
                    >
                      <LuRotateCcw size={13} />
                      Restart
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Summary Overlay (Win / Game Over) */}
            {(hud.status === "won" || hud.status === "lost") && (
              <ArcadeSummary
                cleared={hud.status === "won"}
                mode={mode}
                stageTitle={stageDef.title}
                stageId={stageId}
                score={hud.score}
                maxCombo={hud.maxCombo}
                accuracy={hud.accuracy}
                firedCount={hud.firedCount}
                stars={stars}
                sessionMisses={hud.sessionMisses}
                hasNextStage={hasNextStage}
                onPlayAgain={onRestart}
                onNextStage={onNextStage}
                onDrillWeak={onSelectWeakDrill}
              />
            )}
          </div>
        </div>

        {/* Live Mechanical Keyboard Deck directly beneath the Arena */}
        <LiveKeyboardDeck
          keyboardMode={mode}
          activeKeyCode={activeKeyCode}
          targetWord={deckProps.targetWord}
          currentTyped={deckProps.currentTyped}
          romanBuffer={deckProps.romanBuffer}
          bijoyEvents={deckProps.bijoyEvents}
          detectedPipeline={
            mode === "english" ? "english" : mode === "avro" ? "built-in-avro" : "built-in-bijoy"
          }
        />
      </div>

      {/* Right 30%: Sticky Beginner Coach Panel (Concept 06) */}
      <BeginnerCoachSidebar
        mode={mode}
        stageId={stageId}
        stageTitle={stageDef.title}
        catalog={catalog}
        activeTarget={hud.coachTarget}
        hintsEnabled={hintsEnabled}
        weakMisses={combinedWeak}
        isPlaying={hud.status === "playing"}
        onSelectWeakDrill={onSelectWeakDrill}
      />
    </div>
  );
}
