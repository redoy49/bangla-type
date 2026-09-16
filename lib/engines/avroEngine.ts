/**
 * Avro Phonetic Transliteration Engine
 *
 * Converts a buffer of Roman (English) keystrokes into Bangla Unicode text
 * using phonetic rules, the same core idea as OmicroLab Avro Keyboard.
 *
 * DESIGN
 * ------
 * The engine never mutates Bangla output directly. Instead it keeps the
 * *Roman* keystroke buffer as the single source of truth for the word
 * currently being typed, and re-transliterates that buffer from scratch on
 * every keystroke (including backspace). This makes backspace-in-the-middle
 * of a phonetic sequence trivial and always correct — there is no separate
 * "undo transliteration" logic to get wrong.
 *
 *   keydown -> buffer.push(char) -> transliterate(buffer) -> render
 *   backspace -> buffer.pop() -> transliterate(buffer) -> render
 *
 * A word boundary (space / enter / punctuation) commits the current
 * transliterated output and resets the buffer for the next word.
 *
 * ALGORITHM
 * ---------
 * 1. Tokenize the Roman buffer greedily, longest-match-first, against a
 *    phonetic pattern table (vowels, consonants, and special conjunct
 *    shortcuts like "ksh" -> ক্ষ, "gg"/"jn" -> জ্ঞ).
 * 2. Walk the resulting tokens and assemble Bangla text:
 *    - Two consecutive consonants with no vowel between them are joined
 *      automatically with hasanta (্) to form a juktoborno (e.g. k + t ->
 *      ক্‌ + ত -> ক্ত), exactly like real Avro's "auto-jukto" behavior.
 *    - A vowel immediately after a consonant becomes a dependent kar sign
 *      (ি, ী, ু, ...) attached to that consonant, instead of an independent
 *      vowel letter.
 *    - "o" after a consonant is the inherent vowel and produces no visible
 *      kar (e.g. "kOr" -> ক + র -> spoken "kor" is written কর, no vowel sign
 *      needed since অ is inherent).
 *    - A vowel at the start of a word, or immediately after another vowel,
 *      is rendered as an independent vowel letter (অ আ ই ঈ ...).
 *
 * This is a faithful, extensible subset of Avro's rule set covering the
 * common cases described in the spec (kh, ng, aa, jukto via consonant+
 * consonant). It is not a byte-for-byte port of OmicroLab's closed rule
 * engine; new patterns can be added to PATTERNS without touching the
 * assembly logic below.
 */

export type AvroTokenType = "vowel" | "consonant" | "modifier" | "punct";

export interface AvroToken {
  type: AvroTokenType;
  /** Independent form (word-initial / after another vowel), if a vowel. */
  independent?: string;
  /** Dependent kar form (after a consonant), if a vowel. "" = inherent (no visible sign). */
  kar?: string;
  /** Bangla glyph, if a consonant or modifier. */
  glyph?: string;
  /** Original matched Roman text, for fallback rendering. */
  raw: string;
}

// Ordered by descending pattern length so longer matches always win
// ("kh" is checked before "k", "rri" before "r", etc). Within equal length,
// declaration order is the tie-break.
const VOWELS: Array<[string, { independent: string; kar: string }]> = [
  ["OU", { independent: "ঔ", kar: "ৌ" }],
  ["OI", { independent: "ঐ", kar: "ৈ" }],
  ["rri", { independent: "ঋ", kar: "ৃ" }],
  ["oo", { independent: "ঊ", kar: "ূ" }],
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
  ["a", { independent: "আ", kar: "া" }],
  ["i", { independent: "ই", kar: "ি" }],
  ["u", { independent: "উ", kar: "ু" }],
  ["e", { independent: "এ", kar: "ে" }],
  ["o", { independent: "অ", kar: "" }],
];

// Special multi-letter conjunct shortcuts, checked before the generic
// consonant-cluster auto-jukto logic. These map directly to a pre-built
// jukto glyph string (already containing hasanta).
const CONJUNCT_SHORTCUTS: Array<[string, string]> = [
  ["kkh", "ক্ষ"],
  ["ksh", "ক্ষ"],
  ["gg", "জ্ঞ"],
  ["gy", "জ্ঞ"],
  ["jn", "জ্ঞ"],
  ["shr", "শ্র"],
  ["ntr", "ন্ত্র"],
  ["ndr", "ন্দ্র"],
  ["ttw", "ত্ত্ব"],
];

const CONSONANTS: Array<[string, string]> = [
  // digraphs first (longest match)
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
  ["ng", "ঙ"],
  ["Ng", "ঙ"],
  ["NG", "ঞ"],
  ["sh", "শ"],
  ["Sh", "ষ"],
  ["ss", "ষ"],
  ["T", "ট"],
  ["D", "ড"],
  ["N", "ণ"],
  ["R", "ড়"],
  ["y", "য়"],
  ["Y", "য"],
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
  ["w", "ও"],
  ["x", "ক্স"],
  ["q", "ক"],
];

const MODIFIERS: Array<[string, string]> = [
  [":", "ঃ"], // visarga
  ["^", "ং"], // anusvara / chandrabindu-ish shortcut
  ["`", ""], // explicit hasanta suppressor (renders nothing, breaks a jukto)
];

// Digits and common punctuation pass through untouched.
const PASSTHROUGH = /[0-9\s.,!?;'"()\-/]/;

interface Matcher {
  pattern: string;
  consume: (rest: string) => AvroToken;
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

  // Longest pattern first = greedy longest match.
  matchers.sort((a, b) => b.pattern.length - a.pattern.length);
  return matchers;
}

const MATCHERS = buildMatchers();
const HASANTA = "্";

/** Tokenizes a raw Roman buffer into AvroTokens via greedy longest match. */
export function tokenizeAvroBuffer(buffer: string): AvroToken[] {
  const tokens: AvroToken[] = [];
  let i = 0;

  outer: while (i < buffer.length) {
    if (PASSTHROUGH.test(buffer[i])) {
      tokens.push({ type: "punct", raw: buffer[i], glyph: buffer[i] });
      i++;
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

    // Unrecognized character: pass it through as-is (keeps typing unblocked).
    tokens.push({ type: "punct", raw: buffer[i], glyph: buffer[i] });
    i++;
  }

  return tokens;
}

/** Assembles Bangla Unicode text from a token stream (auto-jukto + kar logic). */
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
        // explicit suppressor: consumes silently, resets jukto chaining
        prevType = null;
        continue;
      }
      out += token.glyph;
      prevType = "modifier";
      continue;
    }

    if (token.type === "consonant") {
      out += token.glyph;
      const followedByConsonant = next?.type === "consonant";
      if (followedByConsonant) {
        // auto-jukto: chain into the next consonant with hasanta, no
        // inherent vowel is written for this consonant.
        out += HASANTA;
      }
      prevType = "consonant";
      continue;
    }

    if (token.type === "vowel") {
      if (prevType === "consonant") {
        // dependent kar form attached to the consonant just written
        out += token.kar;
      } else {
        // word-initial or after another vowel: independent letter
        out += token.independent;
      }
      prevType = "vowel";
      continue;
    }
  }

  return out;
}

/** Convenience: Roman buffer -> Bangla Unicode string in one call. */
export function transliterateAvro(buffer: string): string {
  return assembleAvroTokens(tokenizeAvroBuffer(buffer));
}

/** Characters that end a phonetic word and should flush the buffer. */
export const AVRO_WORD_BOUNDARY = /[\s.,!?;:()"'\-/\n]/;
