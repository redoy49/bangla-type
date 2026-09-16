import englishData from "@/data/englishWords.json";
import banglaData from "@/data/banglaWords.json";
import type { BanglaCategory, Language } from "@/lib/types";

function shuffleSample<T>(pool: T[], count: number): T[] {
  const arr = [...pool];
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    if (arr.length === 0) arr.push(...pool); // wrap around for large counts
    const idx = Math.floor(Math.random() * arr.length);
    out.push(arr[idx]);
    arr.splice(idx, 1);
  }
  return out;
}

export function generateWords(
  language: Language,
  count: number,
  category: BanglaCategory = "general",
  weakChars: Set<string> | null = null
): string[] {
  const pool: string[] =
    language === "english" ? englishData.common : (banglaData[category] ?? banglaData.general);

  if (weakChars && weakChars.size > 0) {
    // Weak-character adaptive practice: bias sampling toward words that
    // contain at least one of the user's frequently-mistyped characters.
    const weighted = pool.filter((w) => [...weakChars].some((c) => w.includes(c)));
    if (weighted.length >= Math.min(count, 5)) {
      return shuffleSample(weighted, count);
    }
  }

  return shuffleSample(pool, count);
}

/** Generates a long word stream for time-based tests (more than needed, extended on demand). */
export function generateWordStream(
  language: Language,
  category: BanglaCategory = "general",
  batchSize = 40
): string[] {
  return generateWords(language, batchSize, category);
}
