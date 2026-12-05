import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { computeWordAlignedStats } from "@/lib/engines/coreEngine";
import { splitGraphemes } from "@/lib/engines/graphemeEngine";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
import type { Duration, KeyboardMode, Language, TestMode } from "@/lib/types";
import { calculateConsistency } from "@/lib/utils/accuracy";

const SECRET =
  process.env.LEADERBOARD_SECRET ?? "banglatype-local-dev-secret-set-env-in-production";

export interface LeaderboardSessionPayload {
  sessionId: string;
  language: Language;
  keyboardMode: KeyboardMode;
  testMode: TestMode;
  duration: Duration;
  isDaily: boolean;
  dailyDate: string | null;
  wordsHash: string;
  issuedAt: number;
}

export function hashWords(words: string[]): string {
  return createHash("sha256").update(words.join(" ")).digest("hex").slice(0, 24);
}

export function issueSessionToken(input: {
  language: Language;
  keyboardMode: KeyboardMode;
  testMode: TestMode;
  duration: Duration;
  isDaily: boolean;
  dailyDate: string | null;
  words: string[];
}): string {
  const payload: LeaderboardSessionPayload = {
    sessionId: randomUUID(),
    language: input.language,
    keyboardMode: input.keyboardMode,
    testMode: input.testMode,
    duration: input.duration,
    isDaily: input.isDaily,
    dailyDate: input.dailyDate,
    wordsHash: hashWords(input.words),
    issuedAt: Date.now(),
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): LeaderboardSessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const expectedSig = createHmac("sha256", SECRET).update(encoded).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as LeaderboardSessionPayload;
  } catch {
    return null;
  }
}

export interface VerifySubmissionInput {
  sessionToken: string;
  targetWords: string[];
  typedText: string;
  keystrokeDeltas: number[];
  wpmSamples: number[];
  backspaces: number;
  now?: number;
}

export type VerifySubmissionResult =
  | {
      ok: true;
      session: LeaderboardSessionPayload;
      wpm: number;
      rawWpm: number;
      accuracy: number;
      consistency: number;
      skillScore: number;
      skillLevel: string;
    }
  | { ok: false; reason: string };

export function verifyAndScoreSubmission(input: VerifySubmissionInput): VerifySubmissionResult {
  const session = verifySessionToken(input.sessionToken);
  if (!session) {
    return { ok: false, reason: "Invalid or tampered session token." };
  }

  if (hashWords(input.targetWords) !== session.wordsHash) {
    return { ok: false, reason: "Submitted word list does not match signed test session." };
  }

  const now = input.now ?? Date.now();
  const wallElapsedMs = now - session.issuedAt;
  const maxAllowedMs = (session.duration + 1800) * 1000;
  if (wallElapsedMs < 3000 || wallElapsedMs > maxAllowedMs) {
    return { ok: false, reason: "Test session timing out of valid bounds." };
  }
  if (session.testMode === "time" && wallElapsedMs < session.duration * 1000 - 1500) {
    return { ok: false, reason: "Timed test submitted before test duration elapsed." };
  }

  // Validate keystroke delta integrity (catches pasted/bot submissions)
  if (input.keystrokeDeltas.some((d) => !Number.isFinite(d) || d < 0 || d > 120000)) {
    return { ok: false, reason: "Invalid keystroke timing telemetry." };
  }

  const locale = session.language === "bangla" ? "bn" : "en";
  const typedTextTrimmed = input.typedText.trimEnd();
  const typedG = splitGraphemes(typedTextTrimmed, locale);

  if (typedG.length < 5) {
    return { ok: false, reason: "Too few characters typed for leaderboard submission." };
  }

  if (input.keystrokeDeltas.length < Math.max(4, Math.floor(typedG.length * 0.3))) {
    return { ok: false, reason: "Insufficient keystroke telemetry." };
  }

  // Reject impossible robotic uniformity (< 18ms mean with < 2ms variance)
  if (input.keystrokeDeltas.length >= 12) {
    const mean = input.keystrokeDeltas.reduce((s, v) => s + v, 0) / input.keystrokeDeltas.length;
    const variance =
      input.keystrokeDeltas.reduce((s, v) => s + (v - mean) ** 2, 0) / input.keystrokeDeltas.length;
    if (mean < 18 && variance < 4) {
      return { ok: false, reason: "Automated/bot typing pattern detected." };
    }
  }

  const effectiveMs =
    session.testMode === "time" || session.testMode === "daily" || session.testMode === "passage"
      ? session.duration * 1000
      : Math.max(wallElapsedMs, input.keystrokeDeltas.reduce((a, b) => a + b, 0));

  const typedWordsList = typedTextTrimmed.length > 0 ? typedTextTrimmed.split(" ") : [];
  const stats = computeWordAlignedStats({
    targetWords: input.targetWords,
    typedWords: typedWordsList,
    currentTyped: "",
    locale,
    startTime: 0,
    now: effectiveMs,
    backspaceCount: input.backspaces,
  });
  if (stats.wpm > 240) {
    return { ok: false, reason: "Reported speed exceeds plausible human ceiling." };
  }
  if (stats.accuracy < 50) {
    return { ok: false, reason: "Minimum 50% accuracy required for leaderboard." };
  }

  const consistency = calculateConsistency(input.wpmSamples);
  const totalChars = stats.correctChars + stats.incorrectChars + stats.extraChars;
  const skillScore = calculateSkillScore({
    wpm: stats.wpm,
    accuracy: stats.accuracy,
    consistency,
    backspaces: stats.backspaces,
    totalChars,
  });

  return {
    ok: true,
    session,
    wpm: stats.wpm,
    rawWpm: stats.rawWpm,
    accuracy: stats.accuracy,
    consistency,
    skillScore,
    skillLevel: getSkillLevel(skillScore),
  };
}
