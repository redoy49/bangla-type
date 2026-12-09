import englishData from "@/data/englishWords.json";
import banglaData from "@/data/banglaWords.json";
import passagesData from "@/data/banglaPassages.json";
import type { BanglaCategory, Language } from "@/lib/types";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleSample<T>(pool: T[], count: number, rng: () => number = Math.random): T[] {
  const arr = [...pool];
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    if (arr.length === 0) arr.push(...pool);
    const idx = Math.floor(rng() * arr.length);
    out.push(arr[idx]);
    arr.splice(idx, 1);
  }
  return out;
}

export function generateWords(
  language: Language,
  count: number,
  category: BanglaCategory = "general",
  weakChars: Set<string> | null = null,
  seed?: string
): string[] {
  const pool: string[] =
    language === "english" ? englishData.common : (banglaData[category] ?? banglaData.general);
  const rng = seed ? mulberry32(hashStringSeed(seed)) : Math.random;

  if (weakChars && weakChars.size > 0) {
    const weighted = pool.filter((w) => [...weakChars].some((c) => w.includes(c)));
    if (weighted.length >= Math.min(count, 5)) {
      return shuffleSample(weighted, count, rng);
    }
  }

  return shuffleSample(pool, count, rng);
}

export function generatePassageWords(language: Language, seed?: string): string[] {
  const list = language === "english" ? passagesData.english : passagesData.bangla;
  const rng = seed ? mulberry32(hashStringSeed(seed)) : Math.random;
  const startIdx = Math.floor(rng() * list.length);
  const words: string[] = [];
  // Chain passages so a 3m–5m Govt Exam never runs short of words
  while (words.length < 240) {
    for (let offset = 0; offset < list.length && words.length < 240; offset++) {
      const item = list[(startIdx + offset) % list.length];
      words.push(...item.text.trim().split(/\s+/));
    }
  }
  return words;
}

export function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateDailyWords(language: Language, dateKey = getTodayDateKey()): string[] {
  return generatePassageWords(language, `daily:${language}:${dateKey}`);
}

export function getPassagePresets(language: Language) {
  return language === "english" ? passagesData.english : passagesData.bangla;
}

const ENGLISH_ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

const BANGLA_ALPHABET_AND_SIGNS = [
  // স্বরবর্ণ (১১)
  "অ", "আ", "ই", "ঈ", "উ", "ঊ", "ঋ", "এ", "ঐ", "ও", "ঔ",
  // ব্যঞ্জনবর্ণ ও বিশেষ চিহ্ন (৩৯)
  "ক", "খ", "গ", "ঘ", "ঙ",
  "চ", "ছ", "জ", "ঝ", "ঞ",
  "ট", "ঠ", "ড", "ঢ", "ণ",
  "ত", "থ", "দ", "ধ", "ন",
  "প", "ফ", "ব", "ভ", "ম",
  "য", "র", "ল", "শ", "ষ", "স", "হ",
  "ড়", "ঢ়", "য়", "ৎ", "ং", "ঃ", "ঁ",
  // কার চিহ্ন (ক-কার থেকে কৌ-কার)
  "কা", "কি", "কী", "কু", "কূ", "কৃ", "কে", "কৈ", "কো", "কৌ",
  // ফলা ও রেফ চিহ্ন (য, র, রেফ, ব, ল, ম, ন)
  "ক্য", "ক্র", "র্ক", "ক্ব", "ক্ল", "স্ম", "স্ন",
];

export function generateAlphabetWords(language: Language): string[] {
  return language === "english" ? [...ENGLISH_ALPHABET] : [...BANGLA_ALPHABET_AND_SIGNS];
}

export function generateWordStream(
  language: Language,
  category: BanglaCategory = "general",
  batchSize = 40
): string[] {
  return generateWords(language, batchSize, category);
}
