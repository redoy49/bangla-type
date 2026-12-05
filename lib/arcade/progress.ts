import type { ArcadeMode, ArenaSkin, StageId } from "@/lib/arcade/curriculum";

export interface ArcadeProgress {
  skin: ArenaSkin;
  hintsEnabled: boolean;
  highScores: Partial<Record<ArcadeMode, number>>;
  bestCombos: Partial<Record<ArcadeMode, number>>;
  stageStars: Record<string, 1 | 2 | 3>;
  weakMisses: Partial<Record<ArcadeMode, Record<string, number>>>;
}

const STORAGE_KEY = "banglatype:arcade:v1";

export const DEFAULT_ARCADE_PROGRESS: ArcadeProgress = {
  skin: "cosmic",
  hintsEnabled: true,
  highScores: {},
  bestCombos: {},
  stageStars: {},
  weakMisses: {},
};

export function loadArcadeProgress(): ArcadeProgress {
  if (typeof window === "undefined") return DEFAULT_ARCADE_PROGRESS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ARCADE_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ArcadeProgress>;
    return {
      skin: parsed.skin === "radar" ? "radar" : "cosmic",
      hintsEnabled: parsed.hintsEnabled ?? true,
      highScores: parsed.highScores ?? {},
      bestCombos: parsed.bestCombos ?? {},
      stageStars: parsed.stageStars ?? {},
      weakMisses: parsed.weakMisses ?? {},
    };
  } catch {
    return DEFAULT_ARCADE_PROGRESS;
  }
}

export function saveArcadeProgress(progress: ArcadeProgress): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota failures
  }
}

export function stageStarKey(mode: ArcadeMode, stageId: StageId): string {
  return `${mode}:${stageId}`;
}

export function recordRunOutcome(
  current: ArcadeProgress,
  params: {
    mode: ArcadeMode;
    stageId: StageId;
    score: number;
    maxCombo: number;
    stars: 1 | 2 | 3;
    cleared: boolean;
    sessionMisses: Record<string, number>;
  }
): ArcadeProgress {
  const prevHigh = current.highScores[params.mode] ?? 0;
  const prevCombo = current.bestCombos[params.mode] ?? 0;
  const starKey = stageStarKey(params.mode, params.stageId);
  const prevStars = current.stageStars[starKey] ?? 0;

  const existingModeWeak = { ...(current.weakMisses[params.mode] ?? {}) };
  for (const [glyph, count] of Object.entries(params.sessionMisses)) {
    if (count > 0) {
      existingModeWeak[glyph] = (existingModeWeak[glyph] ?? 0) + count;
    }
  }

  const next: ArcadeProgress = {
    ...current,
    highScores: {
      ...current.highScores,
      [params.mode]: Math.max(prevHigh, params.score),
    },
    bestCombos: {
      ...current.bestCombos,
      [params.mode]: Math.max(prevCombo, params.maxCombo),
    },
    stageStars: params.cleared
      ? {
          ...current.stageStars,
          [starKey]: Math.max(prevStars, params.stars) as 1 | 2 | 3,
        }
      : current.stageStars,
    weakMisses: {
      ...current.weakMisses,
      [params.mode]: existingModeWeak,
    },
  };

  saveArcadeProgress(next);
  return next;
}
