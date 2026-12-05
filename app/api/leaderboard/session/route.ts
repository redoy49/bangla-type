import { NextResponse } from "next/server";
import { z } from "zod";
import { issueSessionToken } from "@/lib/leaderboard/anticheat";
import {
  generateDailyWords,
  generatePassageWords,
  generateWords,
  getTodayDateKey,
} from "@/lib/wordGenerator";

export const dynamic = "force-dynamic";

const SessionRequestSchema = z.object({
  language: z.enum(["english", "bangla"]),
  keyboardMode: z.enum(["english", "avro", "bijoy"]),
  testMode: z.enum(["time", "words", "passage", "daily", "practice", "custom"]),
  duration: z.union([
    z.literal(15),
    z.literal(30),
    z.literal(60),
    z.literal(180),
    z.literal(300),
  ]),
  wordCount: z.union([z.literal(10), z.literal(25), z.literal(50), z.literal(100)]).optional(),
  category: z.enum(["general", "formal", "exam", "journalism", "casual"]).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = SessionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid test configuration." }, { status: 400 });
    }

    const { language, keyboardMode, testMode, duration, wordCount, category } = parsed.data;
    const isDaily = testMode === "daily";
    const dailyDate = isDaily ? getTodayDateKey() : null;

    let words: string[];
    if (isDaily) {
      words = generateDailyWords(language, dailyDate ?? undefined);
    } else if (testMode === "passage") {
      words = generatePassageWords(language);
    } else {
      const timedTargetCount = Math.min(600, Math.max(100, Math.ceil((duration / 60) * 260)));
      const count = testMode === "words" ? (wordCount ?? 25) : timedTargetCount;
      words = generateWords(language, count, category ?? "general");
    }

    const sessionToken = issueSessionToken({
      language,
      keyboardMode,
      testMode,
      duration,
      isDaily,
      dailyDate,
      words,
    });

    return NextResponse.json({ sessionToken, words, dailyDate });
  } catch {
    return NextResponse.json({ error: "Failed to initialize session." }, { status: 500 });
  }
}
