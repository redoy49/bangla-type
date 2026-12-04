/**
 * Bijoy Classic (SutonnyMJ ANSI) -> Bangla Unicode Converter
 *
 * Converts legacy Bijoy ANSI character streams produced by Windows Bijoy
 * Bayanno (when set to "Bijoy Classic" mode) into normalized Bangla Unicode
 * in real time, so typists using external Bijoy Classic software work
 * seamlessly without changing their OS keyboard mode.
 */

import { normalizeText } from "@/lib/engines/graphemeEngine";

// Multi-character SutonnyMJ ANSI sequences (sorted longest-first below)
const B2U_MULTI: ReadonlyArray<[string, string]> = [
  ["Av", "আ"],
  ["ª¨", "্র্য"],
  ["¤£", "ম্ভ্র"],
  ["¯Œ", "স্ক্র"],
  ["®Œ", "ষ্ক্র"],
  ["”Q¡", "চ্ছ্ব"],
  ["“Q¡", "চ্ছ্ব"],
  ['"Q¡', "চ্ছ্ব"],
  ["š—¡", "ন্ত্ব"],
  ["šÍ¡", "ন্ত্ব"],
  ["Ë¡", "ত্ত্ব"],
  ["¾¡", "জ্জ্ব"],
  ["•¶", "ঙ্ক্ষ"],
  ["•L", "ঙ্খ"],
  ["•N", "ঙ্ঘ"],
  ["”P", "চ্চ"],
  ["“P", "চ্চ"],
  ['"P', "চ্চ"],
  ["”Q", "চ্ছ"],
  ["“Q", "চ্ছ"],
  ['"Q', "চ্ছ"],
  ["”T", "চ্ঞ"],
  ["“T", "চ্ঞ"],
  ['"T', "চ্ঞ"],
  ["K¡", "ক্ব"],
  ["K¬", "ক্ল"],
  ["Mœ", "গ্ন"],
  ["M¥", "গ্ম"],
  ["Mø", "গ্ল"],
  ["R¡", "জ্ব"],
  ["U¡", "ট্ব"],
  ["U¥", "ট্ম"],
  ["Y^", "ণ্ব"],
  ["Zœ", "ত্ন"],
  ["Z¡", "ত্ব"],
  ["Z¥", "ত্ম"],
  ["_¡", "থ্ব"],
  ["˜M", "দ্গ"],
  ["˜N", "দ্ঘ"],
  ["`N", "দ্ঘ"],
  ["˜¡", "দ্ব"],
  ["™¢", "দ্ভ"],
  ["aŸ", "ধ্ব"],
  ["a¥", "ধ্ম"],
  ["›U", "ন্ট"],
  ["›`", "ন্দ"],
  ["›Ø", "ন্দ্ব"],
  ["š—", "ন্ত"],
  ["šÍ", "ন্ত"],
  ["š‘", "ন্তু"],
  ["š’", "ন্থ"],
  ["š'", "ন্থ"],
  ["š¿", "ন্ত্র"],
  ["š^", "ন্ব"],
  ["bœ", "ন্ন"],
  ["b¥", "ন্ম"],
  ["cœ", "প্ন"],
  ["cø", "প্ল"],
  ["d¬", "ফ্ল"],
  ["eŸ", "ব্ব"],
  ["eø", "ব্ল"],
  ["gœ", "ম্ন"],
  ["¤ú", "ম্প"],
  ["¤^", "ম্ব"],
  ["¤¢", "ম্ভ"],
  ["¤§", "ম্ম"],
  ["¤ø", "ম্ল"],
  ["iæ", "রু"],
  ["i“", "রু"],
  ["iƒ", "রূ"],
  ["j¦", "ল্ব"],
  ["j¥", "ল্ম"],
  ["jø", "ল্ল"],
  ["kœ", "শ্ন"],
  ["k¦", "শ্ব"],
  ["k¥", "শ্ম"],
  ["kø", "শ্ল"],
  ["®‹", "ষ্ক"],
  ["®ú", "ষ্প"],
  ["®§", "ষ্ম"],
  ["¯‹", "স্ক"],
  ["¯—", "স্ত"],
  ["¯Í", "স্ত"],
  ["¯‘", "স্তু"],
  ["¯’", "স্থ"],
  ["¯'", "স্থ"],
  ["¯¿", "স্ত্র"],
  ["¯ú", "স্প"],
  ["¯^", "স্ব"],
  ["¯§", "স্ম"],
  ["¯ø", "স্ল"],
  ["mœ", "স্ন"],
  ["m^", "স্ব"],
  ["nè", "হ্ণ"],
  ["nŸ", "হ্ব"],
  ["n¬", "হ্ল"],
  ["Ü¨", "ন্ধ্য"],
];

const SORTED_MULTI = [...B2U_MULTI].sort((a, b) => b[0].length - a[0].length);

const B2U_SINGLE: Record<string, string> = {
  // Independent vowels
  A: "অ",
  B: "ই",
  C: "ঈ",
  D: "উ",
  E: "ঊ",
  F: "ঋ",
  G: "এ",
  H: "ঐ",
  I: "ও",
  J: "ঔ",
  // Consonants
  K: "ক",
  L: "খ",
  M: "গ",
  N: "ঘ",
  O: "ঙ",
  P: "চ",
  Q: "ছ",
  R: "জ",
  S: "ঝ",
  T: "ঞ",
  U: "ট",
  V: "ঠ",
  W: "ড",
  X: "ঢ",
  Y: "ণ",
  Z: "ত",
  _: "থ",
  "`": "দ",
  a: "ধ",
  b: "ন",
  c: "প",
  d: "ফ",
  e: "ব",
  f: "ভ",
  g: "ম",
  h: "য",
  i: "র",
  j: "ল",
  k: "শ",
  l: "ষ",
  m: "স",
  n: "হ",
  o: "ড়",
  p: "ঢ়",
  q: "য়",
  r: "ৎ",
  // Digits
  "0": "০",
  "1": "১",
  "2": "২",
  "3": "৩",
  "4": "৪",
  "5": "৫",
  "6": "৬",
  "7": "৭",
  "8": "৮",
  "9": "৯",
  // Kars & signs
  v: "া",
  w: "ি",
  x: "ী",
  y: "ু",
  z: "ু",
  æ: "ু",
  "~": "ূ",
  "\u0192": "ূ", // ƒ
  "\u201E": "ৃ", // „
  "\u2026": "ৃ", // …
  "\u2020": "ে", // †
  "\u2021": "ে", // ‡
  "\u2030": "ৈ", // ‰
  "\u02C6": "ৈ", // ˆ
  "\u0160": "ৗ", // Š
  s: "ং",
  t: "ঃ",
  u: "ঁ",
  "^": "ঁ",
  "|": "।",
  "\\": "॥",
  "&": "\u09CD", // hasanta
  // Phala & Reph
  "\u00AA": "\u09CD\u09B0", // ª -> ্র
  "\u00D6": "\u09CD\u09B0", // Ö -> ্র
  "\u00AB": "\u09CD\u09B0", // « -> ্র
  "\u00A8": "\u09CD\u09AF", // ¨ -> ্য
  "\u00A9": "\u09B0\u09CD", // © -> র্ (reph, reordered below)
  // Single-glyph conjuncts
  "°": "ক্ক",
  "±": "ক্ট",
  "²": "ক্ষ্ম",
  "³": "ক্ত",
  "µ": "ক্র",
  "¶": "ক্ষ",
  "ÿ": "ক্ষ",
  "·": "ক্স",
  "¸": "গু",
  "»": "গ্ধ",
  "¼": "ঙ্ক",
  "½": "ঙ্গ",
  "¾": "জ্জ",
  "À": "জ্ঝ",
  "Á": "জ্ঞ",
  "Â": "ঞ্চ",
  "Ã": "ঞ্ছ",
  "Ä": "ঞ্জ",
  "Å": "ঞ্ঝ",
  "Æ": "ট্ট",
  "Ç": "ড্ড",
  "È": "ণ্ট",
  "É": "ণ্ঠ",
  "Ê": "ণ্ড",
  "Û": "ন্ড",
  "Ú": "ন্ঠ",
  "Ü": "ন্ধ",
  "Ý": "ন্স",
  "Ë": "ত্ত",
  "Ì": "ত্থ",
  "Î": "ত্র",
  "Ï": "দ্দ",
  "×": "দ্ধ",
  "Ø": "দ্ব",
  "Ù": "দ্ম",
  "Þ": "প্ট",
  "ß": "প্ত",
  "à": "প্প",
  "á": "প্স",
  "â": "ব্জ",
  "ã": "ব্দ",
  "ä": "ব্ধ",
  "å": "ভ্র",
  "ç": "ম্ফ",
  "é": "ল্ক",
  "ê": "ল্গ",
  "ë": "ল্ট",
  "ì": "ল্ড",
  "í": "ল্প",
  "î": "ল্ফ",
  "ï": "শু",
  "ð": "শ্চ",
  "ó": "ষ্ট",
  "ô": "ষ্ঠ",
  "ò": "ষ্ণ",
  "õ": "ষ্ফ",
  "÷": "স্ট",
  "ö": "স্খ",
  "ù": "স্ফ",
  "û": "হু",
  "ý": "হ্ন",
  "þ": "হ্ম",
  "ü": "হৃ",
  // Quotes / dashes in SutonnyMJ
  "\u00D0": "-",
  "\u00D4": "\u2018",
  "\u00D5": "\u2019",
  "\u00D2": "\u201C",
  "\u00D3": "\u201D",
};

// Characters that cannot appear in standard English/QWERTY Bijoy typing
// and unambiguously signal external Bijoy Classic (SutonnyMJ ANSI) input.
const BIJOY_ANSI_SIGNATURE_REGEX =
  /[\u2020\u2021\u2030\u02C6\u0160\u00A9\u00AA\u00AB\u00A8\u00B6\u00FF\u00B0-\u00B5\u00B7-\u00FF\u201E\u2026\u02DC\u2122\u0161\u203A\u0153\u0178\u0192&|]/;

export function hasBijoyAnsiSignature(text: string): boolean {
  return BIJOY_ANSI_SIGNATURE_REGEX.test(text) || text.includes("Av");
}

const BN_CONS = "[\u0995-\u09B9\u09CE\u09DC\u09DD\u09DF\u09A1\u09A2\u09AF]";
const BN_NUKTA_CONS = `(?:${BN_CONS}\u09BC?)`;
const BN_CLUSTER = `${BN_NUKTA_CONS}(?:\u09CD${BN_NUKTA_CONS})*`;
const LEFT_KARS = "[\u09BF\u09C7\u09C8]"; // ি, ে, ৈ
const REPH_MARK = "\u09B0\u09CD";

/**
 * Converts a Bijoy Classic (SutonnyMJ ANSI) string into normalized Bangla Unicode.
 */
export function convertBijoyAnsiToUnicode(ansi: string): string {
  if (!ansi) return "";

  let r = ansi;

  // 1. Replace multi-char conjuncts longest-first using private-use placeholders
  //    so single-char pass won't split them, while keeping cluster reordering intact.
  const multiTokens: string[] = [];
  for (const [b, u] of SORTED_MULTI) {
    if (!r.includes(b)) continue;
    const idx = multiTokens.length;
    multiTokens.push(u);
    const marker = `\uE002${String.fromCharCode(0xE200 + idx)}\uE002`;
    r = r.split(b).join(marker);
  }

  // 2. Single-char ANSI -> Bangla Unicode pass
  let out = "";
  for (let i = 0; i < r.length; i++) {
    const ch = r[i];
    if (ch === "\uE002") {
      const end = r.indexOf("\uE002", i + 1);
      if (end !== -1) {
        out += r.slice(i, end + 1);
        i = end;
        continue;
      }
    }
    out += B2U_SINGLE[ch] ?? ch;
  }

  // Restore multi-char tokens before cluster reordering
  out = out.replace(/\uE002([\uE200-\uE2FF])\uE002/g, (_, c: string) => {
    return multiTokens[c.charCodeAt(0) - 0xE200] ?? "";
  });

  // 3. Move Reph (র্) from after consonant/cluster (+ optional right kars) to before cluster
  //    Note: reph in ANSI follows the consonant/cluster, e.g. ক + ম + র্ -> ক + র্ + ম.
  out = out.replace(
    new RegExp(`(${BN_CLUSTER})([\u09BE-\u09CC\u09D7]*)${REPH_MARK}`, "g"),
    (_, cluster: string, kars: string) => `${REPH_MARK}${cluster}${kars}`
  );

  // 4. Reorder pre-base kars (ি, ে, ৈ) from before cluster to after cluster
  out = out.replace(
    new RegExp(`(${LEFT_KARS})((?:${REPH_MARK})?${BN_CLUSTER})`, "g"),
    (_, kar: string, cluster: string) => `${cluster}${kar}`
  );

  // 5. Cleanup stray double hasanta & normalize (composes ে+া -> ো, ে+ৗ -> ৌ)
  out = out.replace(/\u09CD\u09CD/g, "\u09CD");
  return normalizeText(out);
}

/**
 * Checks whether an ambiguous ASCII prefix (from the first word of a test)
 * matches the target Bangla word when interpreted as Bijoy Classic ANSI
 * better than when interpreted as QWERTY English Bijoy.
 */
export function isLikelyBijoyAnsiPrefix(
  ansiText: string,
  builtInOutput: string,
  targetWord: string
): boolean {
  if (!ansiText || !targetWord) return false;
  const ansiUni = convertBijoyAnsiToUnicode(ansiText);
  const normTarget = normalizeText(targetWord);
  const normBuiltIn = normalizeText(builtInOutput);
  return normTarget.startsWith(ansiUni) && !normTarget.startsWith(normBuiltIn);
}
