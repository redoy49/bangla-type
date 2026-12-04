import { NextResponse } from "next/server";
import { z } from "zod";
import { createRaceRoom, getRaceRoom } from "@/lib/race/rooms";

export const dynamic = "force-dynamic";

const CreateRaceSchema = z.object({
  language: z.enum(["english", "bangla"]).default("bangla"),
  wordCount: z.number().int().min(10).max(60).default(25),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const roomId = url.searchParams.get("roomId");
  if (!roomId) {
    return NextResponse.json({ error: "roomId required" }, { status: 400 });
  }
  const room = getRaceRoom(roomId);
  if (!room) {
    return NextResponse.json({ error: "Race room not found" }, { status: 404 });
  }
  return NextResponse.json({ room });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateRaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid race configuration" }, { status: 400 });
    }
    const room = createRaceRoom(parsed.data.language, parsed.data.wordCount);
    return NextResponse.json({ roomId: room.id, room });
  } catch {
    return NextResponse.json({ error: "Failed to create race room" }, { status: 500 });
  }
}
