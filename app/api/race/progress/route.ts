import { NextResponse } from "next/server";
import { z } from "zod";
import { updateRacePlayer } from "@/lib/race/rooms";

export const dynamic = "force-dynamic";

const ProgressSchema = z.object({
  roomId: z.string().min(3).max(20),
  playerId: z.string().min(3).max(64),
  nickname: z.string().trim().min(1).max(24),
  progress: z.number().min(0).max(100),
  wpm: z.number().min(0).max(240),
  accuracy: z.number().min(0).max(100),
  finished: z.boolean(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid progress payload" }, { status: 400 });
    }
    const room = updateRacePlayer(parsed.data.roomId, {
      playerId: parsed.data.playerId,
      nickname: parsed.data.nickname,
      progress: parsed.data.progress,
      wpm: parsed.data.wpm,
      accuracy: parsed.data.accuracy,
      finished: parsed.data.finished,
    });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    return NextResponse.json({ room });
  } catch {
    return NextResponse.json({ error: "Failed to update race" }, { status: 500 });
  }
}
