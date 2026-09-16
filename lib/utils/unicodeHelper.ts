import { splitGraphemes, normalizeText } from "@/lib/engines/graphemeEngine";

/** True if the text contains any Bangla Unicode block characters. */
export function containsBangla(text: string): boolean {
  return /[ঀ-৿]/.test(text);
}

/** Joins words with single spaces, grapheme- and NFC-safe. */
export function buildTestText(words: string[]): string {
  return normalizeText(words.join(" "));
}

/** Splits already-normalized target text into words, preserving grapheme integrity. */
export function splitIntoWordGraphemes(text: string, locale: string): string[][] {
  return text.split(" ").map((word) => splitGraphemes(word, locale));
}
