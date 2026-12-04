/**
 * Avro Phonetic Transliteration Engine
 *
 * Converts a buffer of Roman (English) keystrokes into Bangla Unicode text
 * using OmicroLab Avro Phonetic rules.
 *
 * DESIGN
 * ------
 * The Roman keystroke buffer is the single source of truth for the word
 * currently being typed; every keystroke (including Backspace) re-transliterates
 * from scratch.
 */

import { normalizeText } from "@/lib/engines/graphemeEngine";

export type AvroTokenType = "vowel" | "consonant" | "modifier" | "punct" | "phala_w" | "phala_y";

export interface AvroToken {
  type: AvroTokenType;
  /** Independent form (word-initial / after another vowel), if a vowel. */
  independent?: string;
  /** Dependent kar form (after a consonant), if a vowel. "" = inherent (no visible sign). */
  kar?: string;
  /** Bangla glyph, if a consonant, modifier, or punct. */
  glyph?: string;
  /** Original matched Roman text. */
  raw: string;
}

const VOWELS: Array<[string, { independent: string; kar: string }]> = [
  ["OU", { independent: "ঔ", kar: "ৌ" }],
  ["OI", { independent: "ঐ", kar: "ৈ" }],
  ["rri", { independent: "ঋ", kar: "ৃ" }],
  ["oo", { independent: "উ", kar: "ু" }],
  ["ee", { independent: "ঈ", kar: "ী" }],
  ["aa", { independent: "আ", kar: "া" }],
  ["ou", { independent: "ঔ", kar: "ৌ" }],
  ["oi", { independent: "ঐ", kar: "ৈ" }],
  ["ii", { independent: "ঈ", kar: "ী" }],
  ["uu", { independent: "ঊ", kar: "ূ" }],
  ["O", { independent: "ও", kar: "ো" }],
  ["I", { independent: "ঈ", kar: "ী" }],
  ["U", { independent: "ঊ", kar: "ূ" }],
  ["A", { independent: "আ", kar: "া" }],
  ["E", { independent: "এ", kar: "ে" }],
  ["a", { independent: "আ", kar: "া" }],
  ["i", { independent: "ই", kar: "ি" }],
  ["u", { independent: "উ", kar: "ু" }],
  ["e", { independent: "এ", kar: "ে" }],
  ["o", { independent: "অ", kar: "" }],
];

const CONJUNCT_SHORTCUTS: Array<[string, string]> = [
  ["kkh", "ক্ষ"],
  ["ksh", "ক্ষ"],
  ["kSh", "ক্ষ"],
  ["kx", "ক্ষ"],
  ["nggh", "ঙ্ঘ"],
  ["ngg", "ঙ্গ"],
  ["gg", "জ্ঞ"],
  ["gy", "জ্ঞ"],
  ["jn", "জ্ঞ"],
  ["jNG", "জ্ঞ"],
  ["shr", "শ্র"],
  ["ntr", "ন্ত্র"],
  ["ndr", "ন্দ্র"],
  ["ttw", "ত্ত্ব"],
  ["rZ", "\u09B0\u200D\u09CD\u09AF"], // র‍্য (ZWJ)
  ["t``", "ৎ"],
  ["T``", "ৎ"],
];

const CONSONANTS: Array<[string, string]> = [
  ["chh", "ছ"],
  ["kh", "খ"],
  ["gh", "ঘ"],
  ["ch", "ছ"],
  ["jh", "ঝ"],
  ["Th", "ঠ"],
  ["Dh", "ঢ"],
  ["th", "থ"],
  ["dh", "ধ"],
  ["ph", "ফ"],
  ["bh", "ভ"],
  ["Rh", "ঢ়"],
  ["Ng", "ঙ"],
  ["NG", "ঞ"],
  ["sh", "শ"],
  ["Sh", "ষ"],
  ["ss", "ষ"],
  ["T", "ট"],
  ["D", "ড"],
  ["N", "ণ"],
  ["R", "ড়"],
  ["Y", "য়"],
  ["S", "শ"],
  ["C", "চ"],
  ["k", "ক"],
  ["g", "গ"],
  ["c", "চ"],
  ["j", "জ"],
  ["t", "ত"],
  ["d", "দ"],
  ["n", "ন"],
  ["p", "প"],
  ["f", "ফ"],
  ["b", "ব"],
  ["v", "ভ"],
  ["m", "ম"],
  ["z", "য"],
  ["r", "র"],
  ["l", "ল"],
  ["s", "স"],
  ["h", "হ"],
  ["x", "ক্স"],
  ["q", "ক"],
];

const MODIFIERS: Array<[string, string]> = [
  ["ng", "ং"], // anusvara (bangla -> বাংলা, rong -> রং)
  [":", "ঃ"], // visarga
  ["^", "ঁ"], // chandrabindu (ca^d -> চাঁদ)
  ["$", "৳"], // taka sign
  [",,", "\u09CD"], // explicit visible hasanta
  ["`", ""], // explicit suppressor / boundary
];

const BANGLA_DIGITS: Record<string, string> = {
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
};

const PASSTHROUGH = /[\s,!?;'"()\-/]/;

interface Matcher {
  pattern: string;
  consume: (raw: string) => AvroToken;
}

function buildMatchers(): Matcher[] {
  const matchers: Matcher[] = [];

  for (const [pattern, glyph] of CONJUNCT_SHORTCUTS) {
    matchers.push({
      pattern,
      consume: (raw) => ({ type: "consonant", glyph, raw }),
    });
  }
  for (const [pattern, forms] of VOWELS) {
    matchers.push({
      pattern,
      consume: (raw) => ({
        type: "vowel",
        independent: forms.independent,
        kar: forms.kar,
        raw,
      }),
    });
  }
  for (const [pattern, glyph] of CONSONANTS) {
    matchers.push({
      pattern,
      consume: (raw) => ({ type: "consonant", glyph, raw }),
    });
  }
  for (const [pattern, glyph] of MODIFIERS) {
    matchers.push({
      pattern,
      consume: (raw) => ({ type: "modifier", glyph, raw }),
    });
  }

  matchers.sort((a, b) => b.pattern.length - a.pattern.length);
  return matchers;
}

const MATCHERS = buildMatchers();
const HASANTA = "\u09CD";

/** Tokenizes a raw Roman buffer into AvroTokens via greedy longest match. */
export function tokenizeAvroBuffer(buffer: string): AvroToken[] {
  const tokens: AvroToken[] = [];
  let i = 0;

  outer: while (i < buffer.length) {
    const ch = buffer[i];

    // Digits -> Bangla digits (০-৯)
    if (ch in BANGLA_DIGITS) {
      tokens.push({ type: "punct", raw: ch, glyph: BANGLA_DIGITS[ch] });
      i++;
      continue;
    }

    // Period -> decimal point between digits, otherwise dari (।)
    if (ch === ".") {
      const prevIsDigit = i > 0 && /[0-9]/.test(buffer[i - 1]);
      const nextIsDigit = i + 1 < buffer.length && /[0-9]/.test(buffer[i + 1]);
      tokens.push({
        type: "punct",
        raw: ".",
        glyph: prevIsDigit && nextIsDigit ? "." : "।",
      });
      i++;
      continue;
    }

    // Colon between digits stays ':' (e.g. 9:45), otherwise visarga
    if (ch === ":") {
      const prevIsDigit = i > 0 && /[0-9]/.test(buffer[i - 1]);
      const nextIsDigit = i + 1 < buffer.length && /[0-9]/.test(buffer[i + 1]);
      if (prevIsDigit && nextIsDigit) {
        tokens.push({ type: "punct", raw: ":", glyph: ":" });
        i++;
        continue;
      }
    }

    if (PASSTHROUGH.test(ch)) {
      tokens.push({ type: "punct", raw: ch, glyph: ch });
      i++;
      continue;
    }

    // Context-sensitive `w` (b-phala after consonant, 'ও' otherwise)
    if (ch === "w") {
      tokens.push({ type: "phala_w", raw: "w" });
      i++;
      continue;
    }

    // Context-sensitive `y` (ya-phala after consonant, 'য়' otherwise)
    if (ch === "y") {
      tokens.push({ type: "phala_y", raw: "y" });
      i++;
      continue;
    }

    // Context-sensitive `Z` (ya-phala after consonant, 'য' otherwise)
    if (ch === "Z") {
      tokens.push({ type: "phala_y", raw: "Z", glyph: "য" });
      i++;
      continue;
    }

    // Reph: `rr` followed by a consonant (not `rri` vowel) -> single `র` that auto-juktos
    if (
      buffer.startsWith("rr", i) &&
      !buffer.startsWith("rri", i) &&
      i + 2 < buffer.length &&
      /[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/.test(buffer[i + 2])
    ) {
      tokens.push({ type: "consonant", glyph: "র", raw: "rr" });
      i += 2;
      continue;
    }

    for (const matcher of MATCHERS) {
      const len = matcher.pattern.length;
      if (buffer.startsWith(matcher.pattern, i)) {
        tokens.push(matcher.consume(buffer.slice(i, i + len)));
        i += len;
        continue outer;
      }
    }

    tokens.push({ type: "punct", raw: ch, glyph: ch });
    i++;
  }

  return tokens;
}

/** Assembles Bangla Unicode text from a token stream (auto-jukto + kar + phala logic). */
export function assembleAvroTokens(tokens: AvroToken[]): string {
  let out = "";
  let prevType: AvroTokenType | null = null;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];

    if (token.type === "punct") {
      out += token.glyph ?? token.raw;
      prevType = null;
      continue;
    }

    if (token.type === "modifier") {
      if (token.raw === "`") {
        prevType = null;
        continue;
      }
      if (token.raw === ",,") {
        out += HASANTA + "\u200C";
        prevType = null;
        continue;
      }
      out += token.glyph;
      prevType = "modifier";
      continue;
    }

    if (token.type === "phala_w") {
      if (prevType === "consonant") {
        // ব-ফলা after consonant (e.g. swadhin -> স্বাধীন, bishwo -> বিশ্ব)
        out += "ব";
        const followedByConsonant =
          next?.type === "consonant" || next?.type === "phala_w" || next?.type === "phala_y";
        if (followedByConsonant) out += HASANTA;
        prevType = "consonant";
      } else {
        out += "ও";
        prevType = "vowel";
      }
      continue;
    }

    if (token.type === "phala_y") {
      if (prevType === "consonant") {
        // য-ফলা after consonant (e.g. bybohar -> ব্যবহার, bidyaloy -> বিদ্যালয়)
        out += "য";
        const followedByConsonant =
          next?.type === "consonant" || next?.type === "phala_w" || next?.type === "phala_y";
        if (followedByConsonant) out += HASANTA;
        prevType = "consonant";
      } else {
        out += token.glyph ?? "য়";
        prevType = "consonant";
      }
      continue;
    }

    if (token.type === "consonant") {
      out += token.glyph;
      const followedByConsonant =
        next?.type === "consonant" || next?.type === "phala_w" || next?.type === "phala_y";
      if (followedByConsonant) {
        out += HASANTA;
      }
      prevType = "consonant";
      continue;
    }

    if (token.type === "vowel") {
      if (prevType === "consonant") {
        out += token.kar;
      } else {
        out += token.independent;
      }
      prevType = "vowel";
      continue;
    }
  }

  return normalizeText(out);
}

/** Convenience: Roman buffer -> Bangla Unicode string in one call. */
export function transliterateAvro(buffer: string): string {
  return assembleAvroTokens(tokenizeAvroBuffer(buffer));
}

/** Characters that end a phonetic word and should flush the buffer. */
export const AVRO_WORD_BOUNDARY = /[\s.,!?;:()"'\-/\n]/;
