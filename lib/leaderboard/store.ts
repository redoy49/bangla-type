import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Duration, KeyboardMode, Language } from "@/lib/types";
import { getTodayDateKey } from "@/lib/wordGenerator";

export interface LeaderboardEntry {
  id: string;
  sessionId: string;
  nickname: string;
  language: Language;
  keyboardMode: KeyboardMode;
  duration: Duration;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  skillScore: number;
  skillLevel: string;
  isDaily: boolean;
  dailyDate: string | null;
  verified: boolean;
  createdAt: string;
}

const STORE_PATH = path.join(process.cwd(), "data", "leaderboard.json");

function seedEntries(): LeaderboardEntry[] {
  const today = getTodayDateKey();
  const now = new Date().toISOString();
  return [
    {
      id: "seed-1",
      sessionId: "seed-1",
      nickname: "Tanvir_BD",
      language: "bangla",
      keyboardMode: "bijoy",
      duration: 30,
      wpm: 62,
      rawWpm: 65,
      accuracy: 97.4,
      consistency: 92,
      skillScore: 86,
      skillLevel: "Professional",
      isDaily: false,
      dailyDate: null,
      verified: true,
      createdAt: now,
    },
    {
      id: "seed-2",
      sessionId: "seed-2",
      nickname: "Nusrat_J",
      language: "bangla",
      keyboardMode: "bijoy",
      duration: 60,
      wpm: 54,
      rawWpm: 57,
      accuracy: 96.2,
      consistency: 89,
      skillScore: 81,
      skillLevel: "Professional",
      isDaily: true,
      dailyDate: today,
      verified: true,
      createdAt: now,
    },
    {
      id: "seed-3",
      sessionId: "seed-3",
      nickname: "Rafiq_Avro",
      language: "bangla",
      keyboardMode: "avro",
      duration: 30,
      wpm: 58,
      rawWpm: 61,
      accuracy: 96.8,
      consistency: 91,
      skillScore: 84,
      skillLevel: "Professional",
      isDaily: false,
      dailyDate: null,
      verified: true,
      createdAt: now,
    },
    {
      id: "seed-4",
      sessionId: "seed-4",
      nickname: "Mehedi_Dev",
      language: "english",
      keyboardMode: "english",
      duration: 30,
      wpm: 94,
      rawWpm: 98,
      accuracy: 98.1,
      consistency: 93,
      skillScore: 93,
      skillLevel: "Bangla Power User",
      isDaily: false,
      dailyDate: null,
      verified: true,
      createdAt: now,
    },
    {
      id: "seed-5",
      sessionId: "seed-5",
      nickname: "Sadia_Typist",
      language: "bangla",
      keyboardMode: "avro",
      duration: 30,
      wpm: 49,
      rawWpm: 52,
      accuracy: 95.5,
      consistency: 88,
      skillScore: 77,
      skillLevel: "Professional",
      isDaily: true,
      dailyDate: today,
      verified: true,
      createdAt: now,
    },
  ];
}

function readAll(): LeaderboardEntry[] {
  try {
    if (!existsSync(STORE_PATH)) {
      const initial = seedEntries();
      mkdirSync(path.dirname(STORE_PATH), { recursive: true });
      writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    const raw = readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return seedEntries();
  }
}

function writeAll(entries: LeaderboardEntry[]): void {
  try {
    mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    writeFileSync(STORE_PATH, JSON.stringify(entries.slice(0, 1000), null, 2), "utf8");
  } catch {
    // Ignore read-only filesystem errors in ephemeral environments
  }
}

export function queryLeaderboard(filters: {
  language?: Language;
  keyboardMode?: KeyboardMode;
  duration?: Duration;
  scope?: "all" | "daily";
  dailyDate?: string;
  limit?: number;
}): LeaderboardEntry[] {
  const all = readAll();
  const today = filters.dailyDate ?? getTodayDateKey();

  const filtered = all.filter((e) => {
    if (filters.scope === "daily" && (!e.isDaily || e.dailyDate !== today)) return false;
    if (filters.language && e.language !== filters.language) return false;
    if (filters.keyboardMode && e.keyboardMode !== filters.keyboardMode) return false;
    if (filters.duration && e.duration !== filters.duration) return false;
    return true;
  });

  filtered.sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy || b.skillScore - a.skillScore);
  return filtered.slice(0, filters.limit ?? 50);
}

export function insertLeaderboardEntry(
  entry: Omit<LeaderboardEntry, "id" | "createdAt">
): { saved: LeaderboardEntry; rank: number } {
  const all = readAll();
  // Prevent duplicate submission for the exact same signed session
  const existing = all.find((e) => e.sessionId === entry.sessionId);
  if (existing) {
    const board = queryLeaderboard({
      language: existing.language,
      keyboardMode: existing.keyboardMode,
      duration: existing.duration,
      scope: existing.isDaily ? "daily" : "all",
    });
    const rank = board.findIndex((e) => e.id === existing.id) + 1;
    return { saved: existing, rank: rank || 1 };
  }

  const saved: LeaderboardEntry = {
    ...entry,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  };

  all.push(saved);
  writeAll(all);

  const board = queryLeaderboard({
    language: saved.language,
    keyboardMode: saved.keyboardMode,
    duration: saved.duration,
    scope: saved.isDaily ? "daily" : "all",
    limit: 500,
  });
  const rank = board.findIndex((e) => e.id === saved.id) + 1;
  return { saved, rank: rank || board.length };
}
