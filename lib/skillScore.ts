/**
 * Bangla Skill Score — a composite rating unique to this app, combining
 * speed, accuracy, juktoborno (conjunct) correctness, consistency, and
 * backspace efficiency into one number, then bucketed into a rank.
 */

export interface SkillScoreInput {
  wpm: number;
  accuracy: number;
  consistency: number;
  backspaces: number;
  totalChars: number;
  /** Fraction (0-1) of conjunct-containing words typed correctly, if known. */
  junctoAccuracy?: number;
}

export type SkillLevel =
  | "Beginner"
  | "Office Ready"
  | "Fast Typist"
  | "Professional"
  | "Bangla Power User";

const WPM_CEILING = 100; // WPM treated as "maxed out" for scoring purposes

export function calculateSkillScore(input: SkillScoreInput): number {
  const speedScore = Math.min(100, (input.wpm / WPM_CEILING) * 100);
  const accuracyScore = input.accuracy;
  const consistencyScore = input.consistency;
  const junctoScore = (input.junctoAccuracy ?? input.accuracy / 100) * 100;

  const backspaceRate = input.totalChars > 0 ? input.backspaces / input.totalChars : 0;
  const backspaceEfficiency = Math.max(0, 100 - backspaceRate * 100);

  const score =
    speedScore * 0.3 +
    accuracyScore * 0.3 +
    junctoScore * 0.2 +
    consistencyScore * 0.1 +
    backspaceEfficiency * 0.1;

  return Math.round(score);
}

export function getSkillLevel(score: number): SkillLevel {
  if (score >= 90) return "Bangla Power User";
  if (score >= 75) return "Professional";
  if (score >= 55) return "Fast Typist";
  if (score >= 35) return "Office Ready";
  return "Beginner";
}
