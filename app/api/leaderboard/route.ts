import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAndScoreSubmission } from "@/lib/leaderboard/anticheat";
import { insertLeaderboardEntry, queryLeaderboard } from "@/lib/leaderboard/store";
import type { Duration, KeyboardMode, Language } from "@/lib/types";

export const dynamic = "force-dynamic";

// Lightweight per-IP sliding window rate limiter (20 submissions per 5 min)
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const recent = (rateBuckets.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= 20) return true;
  recent.push(now);
  rateBuckets.set(ip, recent);
  return false;
}

const SubmitSchema = z.object({
  nickname: z.string().trim().min(2).max(24),
  sessionToken: z.string().min(16),
  targetWords: z.array(z.string()).min(1).max(300),
  typedText: z.string().min(1).max(10000),
  keystrokeDeltas: z.array(z.number()).max(5000),
  wpmSamples: z.array(z.number()).max(600),
  backspaces: z.number().int().min(0).max(5000),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const language = url.searchParams.get("language") as Language | null;
  const keyboardMode = url.searchParams.get("keyboardMode") as KeyboardMode | null;
  const durationRaw = url.searchParams.get("duration");
  const scope = (url.searchParams.get("scope") as "all" | "daily" | null) ?? "all";

  const duration = durationRaw ? (Number(durationRaw) as Duration) : undefined;
  const entries = queryLeaderboard({
    language: language ?? undefined,
    keyboardMode: keyboardMode ?? undefined,
    duration: duration && !Number.isNaN(duration) ? duration : undefined,
    scope,
    limit: 50,
  });

  return NextResponse.json({ entries });
}

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "local";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = SubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid nickname (2–24 characters)." },
        { status: 400 }
      );
    }

    const verified = verifyAndScoreSubmission({
      sessionToken: parsed.data.sessionToken,
      targetWords: parsed.data.targetWords,
      typedText: parsed.data.typedText,
      keystrokeDeltas: parsed.data.keystrokeDeltas,
      wpmSamples: parsed.data.wpmSamples,
      backspaces: parsed.data.backspaces,
    });

    if (!verified.ok) {
      return NextResponse.json({ error: verified.reason }, { status: 422 });
    }

    const { saved, rank } = insertLeaderboardEntry({
      sessionId: verified.session.sessionId,
      nickname: parsed.data.nickname,
      language: verified.session.language,
      keyboardMode: verified.session.keyboardMode,
      duration: verified.session.duration,
      wpm: verified.wpm,
      rawWpm: verified.rawWpm,
      accuracy: verified.accuracy,
      consistency: verified.consistency,
      skillScore: verified.skillScore,
      skillLevel: verified.skillLevel,
      isDaily: verified.session.isDaily,
      dailyDate: verified.session.dailyDate,
      verified: true,
    });

    return NextResponse.json({ entry: saved, rank });
  } catch {
    return NextResponse.json({ error: "Failed to save leaderboard entry." }, { status: 500 });
  }
}
