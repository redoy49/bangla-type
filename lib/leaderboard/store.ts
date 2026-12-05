import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { calculateSkillScore, getSkillLevel } from "@/lib/skillScore";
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
const SEED_MARKER_ID = "seed-bijoy30-1";

interface SeedSpec {
  key: string;
  nickname: string;
  language: Language;
  keyboardMode: KeyboardMode;
  duration: Duration;
  wpm: number;
  accuracy: number;
  consistency: number;
  isDaily?: boolean;
}

function makeSeedRow(spec: SeedSpec, today: string, now: string): LeaderboardEntry {
  const skillScore = calculateSkillScore({
    wpm: spec.wpm,
    accuracy: spec.accuracy,
    consistency: spec.consistency,
    backspaces: Math.max(0, Math.round((100 - spec.accuracy) * 1.4)),
    totalChars: spec.wpm * (spec.duration / 60) * 5,
  });

  return {
    id: `seed-${spec.key}`,
    sessionId: `seed-${spec.key}`,
    nickname: spec.nickname,
    language: spec.language,
    keyboardMode: spec.keyboardMode,
    duration: spec.duration,
    wpm: spec.wpm,
    rawWpm: spec.wpm + 3,
    accuracy: spec.accuracy,
    consistency: spec.consistency,
    skillScore,
    skillLevel: getSkillLevel(skillScore),
    isDaily: Boolean(spec.isDaily),
    dailyDate: spec.isDaily ? today : null,
    verified: true,
    createdAt: now,
  };
}

const BD_SEED_PROFILES: SeedSpec[] = [
  // 10 Bangladeshi typists on Bijoy Bayanno 30s
  { key: "bijoy30-1", nickname: "Tanvir_Dhaka", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 68, accuracy: 98.2, consistency: 93 },
  { key: "bijoy30-2", nickname: "Nusrat_Jahan", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 64, accuracy: 97.6, consistency: 91 },
  { key: "bijoy30-3", nickname: "Arif_Chattogram", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 60, accuracy: 96.9, consistency: 90 },
  { key: "bijoy30-4", nickname: "Sadia_Rahman", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 56, accuracy: 96.4, consistency: 89 },
  { key: "bijoy30-5", nickname: "Mahmud_BUET", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 53, accuracy: 95.8, consistency: 88 },
  { key: "bijoy30-6", nickname: "Tasnim_Sylhet", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 49, accuracy: 95.5, consistency: 87 },
  { key: "bijoy30-7", nickname: "Rafiq_Rajshahi", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 46, accuracy: 95.1, consistency: 85 },
  { key: "bijoy30-8", nickname: "Farhan_Khulna", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 43, accuracy: 94.7, consistency: 84 },
  { key: "bijoy30-9", nickname: "Mehedi_Mirpur", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 40, accuracy: 94.2, consistency: 82 },
  { key: "bijoy30-10", nickname: "Mitu_Barishal", language: "bangla", keyboardMode: "bijoy", duration: 30, wpm: 37, accuracy: 93.6, consistency: 81 },

  // Bijoy Bayanno 60s
  { key: "bijoy60-1", nickname: "Tanvir_Dhaka", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 62, accuracy: 97.8, consistency: 92 },
  { key: "bijoy60-2", nickname: "Nusrat_Jahan", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 58, accuracy: 97.1, consistency: 90 },
  { key: "bijoy60-3", nickname: "Arif_Chattogram", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 55, accuracy: 96.5, consistency: 89 },
  { key: "bijoy60-4", nickname: "Sadia_Rahman", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 51, accuracy: 96.0, consistency: 88 },
  { key: "bijoy60-5", nickname: "Mahmud_BUET", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 48, accuracy: 95.4, consistency: 86 },
  { key: "bijoy60-6", nickname: "Tasnim_Sylhet", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 44, accuracy: 95.0, consistency: 85 },
  { key: "bijoy60-7", nickname: "Rafiq_Rajshahi", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 41, accuracy: 94.6, consistency: 84 },
  { key: "bijoy60-8", nickname: "Mitu_Barishal", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 38, accuracy: 94.0, consistency: 82 },

  // Avro Phonetic 30s & 60s
  { key: "avro30-1", nickname: "Mahmud_BUET", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 63, accuracy: 97.9, consistency: 92 },
  { key: "avro30-2", nickname: "Sadia_Rahman", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 59, accuracy: 97.2, consistency: 91 },
  { key: "avro30-3", nickname: "Rafiq_Rajshahi", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 56, accuracy: 96.8, consistency: 90 },
  { key: "avro30-4", nickname: "Tanvir_Dhaka", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 52, accuracy: 96.1, consistency: 88 },
  { key: "avro30-5", nickname: "Nusrat_Jahan", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 49, accuracy: 95.7, consistency: 87 },
  { key: "avro30-6", nickname: "Tasnim_Sylhet", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 45, accuracy: 95.1, consistency: 86 },
  { key: "avro30-7", nickname: "Farhan_Khulna", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 42, accuracy: 94.5, consistency: 84 },
  { key: "avro30-8", nickname: "Mehedi_Mirpur", language: "bangla", keyboardMode: "avro", duration: 30, wpm: 39, accuracy: 93.8, consistency: 83 },

  { key: "avro60-1", nickname: "Mahmud_BUET", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 58, accuracy: 97.3, consistency: 91 },
  { key: "avro60-2", nickname: "Sadia_Rahman", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 54, accuracy: 96.6, consistency: 90 },
  { key: "avro60-3", nickname: "Rafiq_Rajshahi", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 51, accuracy: 96.1, consistency: 88 },
  { key: "avro60-4", nickname: "Tasnim_Sylhet", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 46, accuracy: 95.4, consistency: 86 },
  { key: "avro60-5", nickname: "Farhan_Khulna", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 43, accuracy: 94.8, consistency: 85 },
  { key: "avro60-6", nickname: "Mitu_Barishal", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 40, accuracy: 94.1, consistency: 83 },

  // English 30s & 60s
  { key: "en30-1", nickname: "Mehedi_Mirpur", language: "english", keyboardMode: "english", duration: 30, wpm: 98, accuracy: 98.4, consistency: 94 },
  { key: "en30-2", nickname: "Mahmud_BUET", language: "english", keyboardMode: "english", duration: 30, wpm: 93, accuracy: 97.9, consistency: 92 },
  { key: "en30-3", nickname: "Tanvir_Dhaka", language: "english", keyboardMode: "english", duration: 30, wpm: 88, accuracy: 97.3, consistency: 91 },
  { key: "en30-4", nickname: "Farhan_Khulna", language: "english", keyboardMode: "english", duration: 30, wpm: 84, accuracy: 96.8, consistency: 89 },
  { key: "en30-5", nickname: "Nusrat_Jahan", language: "english", keyboardMode: "english", duration: 30, wpm: 79, accuracy: 96.4, consistency: 88 },
  { key: "en30-6", nickname: "Arif_Chattogram", language: "english", keyboardMode: "english", duration: 30, wpm: 74, accuracy: 95.8, consistency: 87 },
  { key: "en30-7", nickname: "Sadia_Rahman", language: "english", keyboardMode: "english", duration: 30, wpm: 70, accuracy: 95.3, consistency: 86 },
  { key: "en30-8", nickname: "Tasnim_Sylhet", language: "english", keyboardMode: "english", duration: 30, wpm: 65, accuracy: 94.8, consistency: 84 },

  { key: "en60-1", nickname: "Mehedi_Mirpur", language: "english", keyboardMode: "english", duration: 60, wpm: 92, accuracy: 98.0, consistency: 93 },
  { key: "en60-2", nickname: "Mahmud_BUET", language: "english", keyboardMode: "english", duration: 60, wpm: 87, accuracy: 97.4, consistency: 91 },
  { key: "en60-3", nickname: "Tanvir_Dhaka", language: "english", keyboardMode: "english", duration: 60, wpm: 82, accuracy: 96.9, consistency: 90 },
  { key: "en60-4", nickname: "Farhan_Khulna", language: "english", keyboardMode: "english", duration: 60, wpm: 77, accuracy: 96.1, consistency: 88 },
  { key: "en60-5", nickname: "Nusrat_Jahan", language: "english", keyboardMode: "english", duration: 60, wpm: 72, accuracy: 95.6, consistency: 87 },
  { key: "en60-6", nickname: "Mitu_Barishal", language: "english", keyboardMode: "english", duration: 60, wpm: 66, accuracy: 94.9, consistency: 85 },

  // Today's Seeded Daily Challenge (8 Bangladeshi entries)
  { key: "daily-1", nickname: "Tanvir_Dhaka", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 63, accuracy: 97.9, consistency: 92, isDaily: true },
  { key: "daily-2", nickname: "Mahmud_BUET", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 59, accuracy: 97.3, consistency: 91, isDaily: true },
  { key: "daily-3", nickname: "Nusrat_Jahan", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 56, accuracy: 96.8, consistency: 90, isDaily: true },
  { key: "daily-4", nickname: "Sadia_Rahman", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 53, accuracy: 96.2, consistency: 89, isDaily: true },
  { key: "daily-5", nickname: "Arif_Chattogram", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 49, accuracy: 95.7, consistency: 88, isDaily: true },
  { key: "daily-6", nickname: "Tasnim_Sylhet", language: "bangla", keyboardMode: "avro", duration: 60, wpm: 46, accuracy: 95.1, consistency: 86, isDaily: true },
  { key: "daily-7", nickname: "Rafiq_Rajshahi", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 43, accuracy: 94.6, consistency: 85, isDaily: true },
  { key: "daily-8", nickname: "Mitu_Barishal", language: "bangla", keyboardMode: "bijoy", duration: 60, wpm: 40, accuracy: 94.1, consistency: 83, isDaily: true },
];

export function seedEntries(): LeaderboardEntry[] {
  const today = getTodayDateKey();
  const now = new Date().toISOString();
  return BD_SEED_PROFILES.map((spec) => makeSeedRow(spec, today, now));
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
    if (!Array.isArray(parsed)) return seedEntries();

    // Upgrade legacy seed entries once while preserving user-submitted runs
    if (!parsed.some((e) => e.id === SEED_MARKER_ID)) {
      const customUserEntries = parsed.filter((e) => !e.id.startsWith("seed-"));
      const merged = [...customUserEntries, ...seedEntries()];
      writeAll(merged);
      return merged;
    }

    // Keep seeded daily challengers active across midnight rollovers without touching user scores
    const today = getTodayDateKey();
    if (parsed.some((e) => e.id.startsWith("seed-daily-") && e.dailyDate !== today)) {
      const refreshed = parsed.map((e) =>
        e.id.startsWith("seed-daily-") ? { ...e, dailyDate: today } : e
      );
      writeAll(refreshed);
      return refreshed;
    }

    return parsed;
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
