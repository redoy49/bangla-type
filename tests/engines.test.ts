import { describe, expect, it } from "vitest";
import { transliterateAvro } from "@/lib/engines/avroEngine";
import {
  convertBijoyAnsiToUnicode,
  hasBijoyAnsiSignature,
  isLikelyBijoyAnsiPrefix,
} from "@/lib/engines/bijoyAnsiConverter";
import { assembleBijoyKeystrokes, type BijoyKeyEvent } from "@/lib/engines/bijoyEngine";
import { computeWordAlignedStats, countTypingUnits } from "@/lib/engines/coreEngine";
import { normalizeText, popLastGrapheme, splitGraphemes } from "@/lib/engines/graphemeEngine";
import banglaWords from "@/data/banglaWords.json";

function bijoyType(seq: string): { output: string; pendingHint: string | null } {
  const events: BijoyKeyEvent[] = [];
  for (const ch of seq) {
    const shiftKey = /[A-Z~!@#$%^&*()_+{}|:"<>?]/.test(ch);
    events.push({ key: ch, shiftKey });
  }
  return assembleBijoyKeystrokes(events);
}

describe("Built-in Bijoy Bayanno Engine", () => {
  it("types basic consonants, vowels, and kars accurately", () => {
    expect(bijoyType("jfjf").output).toBe(normalizeText("কাকা"));
    expect(bijoyType("hfhf").output).toBe(normalizeText("বাবা"));
  });

  it("reorders pre-base ি, ে, ৈ before single consonants and conjuncts", () => {
    expect(bijoyType("dj").output).toBe(normalizeText("কি"));
    expect(bijoyType("djm").output).toBe(normalizeText("কিম"));
    expect(bijoyType("djgN").output).toBe(normalizeText("ক্ষি"));
    expect(bijoyType("cj").output).toBe(normalizeText("কে"));
    expect(bijoyType("Cj").output).toBe(normalizeText("কৈ"));
    expect(bijoyType("cjf").output).toBe(normalizeText("কো"));
    expect(bijoyType("cjX").output).toBe(normalizeText("কৌ"));
  });

  it("forms independent vowels via g + vowel-sign", () => {
    expect(bijoyType("gf").output).toBe("আ");
    expect(bijoyType("gd").output).toBe("ই");
    expect(bijoyType("gD").output).toBe("ঈ");
    expect(bijoyType("gs").output).toBe("উ");
    expect(bijoyType("gS").output).toBe("ঊ");
    expect(bijoyType("ga").output).toBe("ঋ");
    expect(bijoyType("gc").output).toBe("এ");
    expect(bijoyType("gC").output).toBe("ঐ");
    expect(bijoyType("gx").output).toBe("ও");
    expect(bijoyType("gX").output).toBe("ঔ");
    expect(bijoyType("F").output).toBe("অ");
  });

  it("handles real words with conjuncts and post-consonant Reph", () => {
    // আমি = g f d m (g+f=আ, d=ি before m=ম)
    expect(bijoyType("gfdm").output).toBe(normalizeText("আমি"));
    // বাংলা = h f Q V f
    expect(bijoyType("hfQVf").output).toBe(normalizeText("বাংলা"));
    // কর্ম = j m A (ক + ম + র্)
    expect(bijoyType("jmA").output).toBe(normalizeText("কর্ম"));
    // দৈর্ঘ্য = C l O A Z
    expect(bijoyType("ClOAZ").output).toBe(normalizeText("দৈর্ঘ্য"));
    // বিজ্ঞান = d h u g I f b
    expect(bijoyType("dhugIfb").output).toBe(normalizeText("বিজ্ঞান"));
  });

  it("exposes pendingHint while waiting for consonant or link target", () => {
    expect(bijoyType("d").pendingHint).toBe("ি");
    expect(bijoyType("c").pendingHint).toBe("ে");
    expect(bijoyType("C").pendingHint).toBe("ৈ");
    expect(bijoyType("g").pendingHint).toBe("্");
    expect(bijoyType("dj").pendingHint).toBeNull();
  });
});

describe("External Bijoy Classic (ANSI -> Unicode) Converter", () => {
  it("detects Bijoy ANSI signatures", () => {
    expect(hasBijoyAnsiSignature("Avgvi")).toBe(true);
    expect(hasBijoyAnsiSignature("†mvbvi")).toBe(true);
    expect(hasBijoyAnsiSignature("K&l")).toBe(true);
    expect(hasBijoyAnsiSignature("hello")).toBe(false);
  });

  it("converts classic Bijoy ANSI words to normalized Bangla Unicode", () => {
    expect(convertBijoyAnsiToUnicode("Avgvi")).toBe(normalizeText("আমার"));
    expect(convertBijoyAnsiToUnicode("evsjv")).toBe(normalizeText("বাংলা"));
    expect(convertBijoyAnsiToUnicode("†mvbvi")).toBe(normalizeText("সোনার"));
    expect(convertBijoyAnsiToUnicode("weÁvb")).toBe(normalizeText("বিজ্ঞান"));
    expect(convertBijoyAnsiToUnicode("cix¶v")).toBe(normalizeText("পরীক্ষা"));
    expect(convertBijoyAnsiToUnicode("Kg©")).toBe(normalizeText("কর্ম"));
  });

  it("disambiguates first-word ambiguous ASCII prefix against target word", () => {
    const builtIn = bijoyType("evsjv").output;
    expect(isLikelyBijoyAnsiPrefix("evsjv", builtIn, "বাংলা")).toBe(true);
  });
});

describe("Avro Phonetic Engine", () => {
  it("handles standard phonetic words, ng, phala, reph, chandrabindu, and dari", () => {
    expect(transliterateAvro("ami")).toBe(normalizeText("আমি"));
    expect(transliterateAvro("bangla")).toBe(normalizeText("বাংলা"));
    expect(transliterateAvro("amar sOnar bangla")).toBe(normalizeText("আমার সোনার বাংলা"));
    expect(transliterateAvro("swadhIn")).toBe(normalizeText("স্বাধীন"));
    expect(transliterateAvro("bidyaloy")).toBe(normalizeText("বিদ্যালয়"));
    expect(transliterateAvro("ca^d")).toBe(normalizeText("চাঁদ"));
    expect(transliterateAvro("du:kho")).toBe(normalizeText("দুঃখ"));
    expect(transliterateAvro("orrko")).toBe(normalizeText("অর্ক"));
    expect(transliterateAvro("ami.")).toBe(normalizeText("আমি।"));
    expect(transliterateAvro("3.14")).toBe("৩.১৪");
    expect(transliterateAvro("hoThat``")).toBe(normalizeText("হঠাৎ"));
  });
});

describe("Grapheme Engine & Bangla Corpus Integrity", () => {
  it("pops multi-codepoint Bangla graphemes safely", () => {
    const word = normalizeText("বাড়ি"); // ["বা", "ড়ি"]
    expect(popLastGrapheme(word, "bn")).toBe(normalizeText("বা"));
    expect(popLastGrapheme(normalizeText("বাড়"), "bn")).toBe(normalizeText("বা"));
  });

  it("every word in banglaWords.json segments cleanly", () => {
    for (const list of Object.values(banglaWords)) {
      for (const word of list) {
        const g = splitGraphemes(word, "bn");
        expect(g.length).toBeGreaterThan(0);
        expect(g.join("")).toBe(normalizeText(word));
      }
    }
  });
});

describe("Word-Aligned WPM & Keystroke Accuracy", () => {
  it("prevents missing/extra chars in an earlier word from corrupting later words' WPM", () => {
    const stats = computeWordAlignedStats({
      targetWords: ["hello", "world", "typing", "speed"],
      typedWords: ["hell", "world", "typing", "speed"], // missed 'o' in word 0, rest perfect
      currentTyped: "",
      locale: "en",
      startTime: 0,
      now: 60_000,
      backspaceCount: 0,
    });

    // Word 0: 4 correct (1 missed) + Word 1..3: 5+6+5 = 16 correct + 2 correct spaces = 22 units
    expect(stats.correctChars).toBe(20);
    expect(stats.missedChars).toBe(1);
    expect(stats.wpm).toBe(Math.round(22 / 5));
  });

  it("uses keystroke-fair Bangla Unicode units instead of under-counting conjuncts", () => {
    expect(countTypingUnits(normalizeText("বা"), "bn")).toBe(2);
    expect(countTypingUnits(normalizeText("ক্তি"), "bn")).toBe(4);

    // 12 words of "বাংলা" (5 units each + 11 spaces = 71 units) in 60s -> 14 WPM
    const target = Array.from({ length: 12 }, () => "বাংলা");
    const stats = computeWordAlignedStats({
      targetWords: target,
      typedWords: target,
      currentTyped: "",
      locale: "bn",
      startTime: 0,
      now: 60_000,
      backspaceCount: 0,
    });

    expect(stats.wpm).toBe(Math.round(71 / 5));
  });

  it("accounts for corrected typos in accuracy when keystroke counts are tracked", () => {
    const stats = computeWordAlignedStats({
      targetWords: ["hello", "world"],
      typedWords: ["hello", "world"],
      currentTyped: "",
      locale: "en",
      startTime: 0,
      now: 12_000,
      backspaceCount: 5,
      totalKeystrokes: 25,
      mistakeKeystrokes: 5,
    });

    expect(stats.accuracy).toBe(80);
    expect(stats.wpm).toBe(Math.round((11 / 5) / 0.2));
  });
});
