import type { BanglaFont, EnglishFont, Language } from "@/lib/types";

export const BANGLA_FONT_OPTIONS: { value: BanglaFont; label: string; cssVar: string }[] = [
  { value: "solaimani", label: "SolaimanLipi", cssVar: "var(--font-bangla-solaimani)" },
  { value: "noto", label: "Noto Sans", cssVar: "var(--font-bangla)" },
  { value: "siliguri", label: "Hind Siliguri", cssVar: "var(--font-bangla-siliguri)" },
  { value: "serif", label: "Noto Serif", cssVar: "var(--font-bangla-serif)" },
];

export const ENGLISH_FONT_OPTIONS: { value: EnglishFont; label: string; cssVar: string }[] = [
  { value: "roboto-mono", label: "Roboto Mono", cssVar: "var(--font-english-roboto-mono)" },
  { value: "jetbrains-mono", label: "JetBrains Mono", cssVar: "var(--font-english-jetbrains)" },
  { value: "geist-mono", label: "Geist Mono", cssVar: "var(--font-geist-mono)" },
  { value: "roboto", label: "Roboto Sans", cssVar: "var(--font-english-roboto)" },
];

export function resolveTypingFontFamily(
  language: Language,
  banglaFont: BanglaFont = "solaimani",
  englishFont: EnglishFont = "roboto-mono"
): string {
  if (language === "bangla") {
    return BANGLA_FONT_OPTIONS.find((f) => f.value === banglaFont)?.cssVar ?? "var(--font-bangla-solaimani)";
  }
  return ENGLISH_FONT_OPTIONS.find((f) => f.value === englishFont)?.cssVar ?? "var(--font-english-roboto-mono)";
}
