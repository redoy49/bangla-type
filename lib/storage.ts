import type { TestHistoryEntry, TestSettings } from "@/lib/types";

const HISTORY_KEY = "banglatype:history";
const SETTINGS_KEY = "banglatype:settings";
const STREAK_KEY = "banglatype:streak";
const MAX_HISTORY = 200;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadHistory(): TestHistoryEntry[] {
  if (typeof window === "undefined") return [];
  return safeParse(localStorage.getItem(HISTORY_KEY), []);
}

export function saveHistoryEntry(entry: TestHistoryEntry): TestHistoryEntry[] {
  const history = [entry, ...loadHistory()].slice(0, MAX_HISTORY);
  if (typeof window !== "undefined") {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }
  return history;
}

export function loadSettings(defaults: TestSettings): TestSettings {
  if (typeof window === "undefined") return defaults;
  return { ...defaults, ...safeParse<Partial<TestSettings>>(localStorage.getItem(SETTINGS_KEY), {}) };
}

export function saveSettings(settings: TestSettings): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

interface StreakData {
  current: number;
  best: number;
  lastDate: string | null; // YYYY-MM-DD
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function recordDailyStreak(): StreakData {
  const fallback: StreakData = { current: 0, best: 0, lastDate: null };
  const data = typeof window === "undefined"
    ? fallback
    : safeParse<StreakData>(localStorage.getItem(STREAK_KEY), fallback);

  const today = todayKey();
  if (data.lastDate === today) return data;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextCurrent = data.lastDate === yesterday ? data.current + 1 : 1;
  const next: StreakData = {
    current: nextCurrent,
    best: Math.max(data.best, nextCurrent),
    lastDate: today,
  };

  if (typeof window !== "undefined") {
    localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  }
  return next;
}

export function getStreak(): StreakData {
  if (typeof window === "undefined") return { current: 0, best: 0, lastDate: null };
  return safeParse(localStorage.getItem(STREAK_KEY), { current: 0, best: 0, lastDate: null });
}

/** Aggregates per-character mistake counts across history into a heatmap-ready map. */
export function getMistakeHeatmap(history: TestHistoryEntry[]): Record<string, number> {
  // Mistake maps are stored per-entry in extended history payloads (see
  // useTypingTest's finish handler); this aggregates whatever is present.
  const heatmap: Record<string, number> = {};
  for (const entry of history as (TestHistoryEntry & { mistakeMap?: Record<string, number> })[]) {
    if (!entry.mistakeMap) continue;
    for (const [char, count] of Object.entries(entry.mistakeMap)) {
      heatmap[char] = (heatmap[char] ?? 0) + count;
    }
  }
  return heatmap;
}

export function getPersonalBest(
  history: TestHistoryEntry[],
  language: TestHistoryEntry["language"],
  keyboardMode: TestHistoryEntry["keyboardMode"]
): TestHistoryEntry | null {
  const filtered = history.filter(
    (h) => h.language === language && h.keyboardMode === keyboardMode
  );
  if (filtered.length === 0) return null;
  return filtered.reduce((best, cur) => (cur.wpm > best.wpm ? cur : best));
}
