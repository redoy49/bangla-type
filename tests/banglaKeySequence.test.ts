import { describe, it, expect } from "vitest";
import banglaWords from "../data/banglaWords.json";
import {
  decomposeBijoyWord,
  resolveAvroDeckHint,
  resolveBijoyDeckHint,
  type KeyHintStep,
} from "../lib/engines/banglaKeySequence";
import { assembleBijoyKeystrokes, type BijoyKeyEvent } from "../lib/engines/bijoyEngine";
import { compareGraphemes, isValidClusterPrefix, normalizeText } from "../lib/engines/graphemeEngine";

function stepToBijoyEvent(s: KeyHintStep): BijoyKeyEvent {
  if (s.code.startsWith("Key")) {
    const ch = s.code.slice(3);
    return { key: s.shift ? ch.toUpperCase() : ch.toLowerCase(), shiftKey: s.shift };
  }
  if (s.code === "Digit7" && s.shift) return { key: "&", shiftKey: true };
  if (s.code.startsWith("Digit")) return { key: s.code.slice(5), shiftKey: false };
  if (s.code === "Backslash") return { key: s.shift ? "|" : "\\", shiftKey: s.shift };
  if (s.code === "Comma") return { key: s.shift ? "<" : ",", shiftKey: s.shift };
  if (s.code === "Period") return { key: s.shift ? ">" : ".", shiftKey: s.shift };
  if (s.code === "Slash") return { key: s.shift ? "?" : "/", shiftKey: s.shift };
  if (s.code === "Semicolon") return { key: s.shift ? ":" : ";", shiftKey: s.shift };
  if (s.code === "Minus") return { key: s.shift ? "_" : "-", shiftKey: s.shift };
  return { key: s.display, shiftKey: s.shift };
}

describe("Bangla Key Sequence & Prefix Engine", () => {
  it("handles plain words with NFC nukta correctly ('সময়' -> Shift+W for য়)", () => {
    const hint = resolveBijoyDeckHint({
      targetWord: "সময়",
      currentTyped: "সম",
      bijoyEvents: [
        { key: "n", shiftKey: false },
        { key: "m", shiftKey: false },
      ],
      detectedPipeline: "built-in-bijoy",
    });

    expect(hint.next?.code).toBe("KeyW");
    expect(hint.next?.shift).toBe(true);
    expect(hint.isTypo).toBe(false);
  });

  it("guides akar & suffix kars without skipping ('বাংলা' -> ব -> া -> ং -> ল -> া)", () => {
    const events: BijoyKeyEvent[] = [{ key: "h", shiftKey: false }]; // ব
    const afterB = resolveBijoyDeckHint({
      targetWord: "বাংলা",
      currentTyped: "ব",
      bijoyEvents: events,
      detectedPipeline: "built-in-bijoy",
    });
    expect(afterB.next?.code).toBe("KeyF");
    expect(afterB.next?.display).toBe("া");

    events.push({ key: "f", shiftKey: false }); // া
    const afterBa = resolveBijoyDeckHint({
      targetWord: "বাংলা",
      currentTyped: "বা",
      bijoyEvents: events,
      detectedPipeline: "built-in-bijoy",
    });
    expect(afterBa.next?.code).toBe("KeyQ");
    expect(afterBa.next?.shift).toBe(true);
  });

  it("decomposes split two-part kars ('কোনো' & 'গৌরব') in Bijoy order", () => {
    const konoSteps = decomposeBijoyWord("কোনো").flatMap((c) => c.steps);
    expect(konoSteps.map((s) => s.keyLabel)).toEqual(["C", "J", "F", "C", "B", "F"]);

    // Mid-cluster after typing C (ে) while currentTyped is still ""
    const mid = resolveBijoyDeckHint({
      targetWord: "কোনো",
      currentTyped: "",
      bijoyEvents: [{ key: "c", shiftKey: false }],
      detectedPipeline: "built-in-bijoy",
    });
    expect(mid.next?.code).toBe("KeyJ");

    // After typing C + J ("কে"), must hint KeyF ("া") before jumping to "নো"
    const beforeAkar = resolveBijoyDeckHint({
      targetWord: "কোনো",
      currentTyped: "কে",
      bijoyEvents: [
        { key: "c", shiftKey: false },
        { key: "j", shiftKey: false },
      ],
      detectedPipeline: "built-in-bijoy",
    });
    expect(beforeAkar.next?.code).toBe("KeyF");
    expect(beforeAkar.next?.display).toBe("া");

    const gourobFirst = decomposeBijoyWord("গৌরব")[0].steps;
    expect(gourobFirst.map((s) => s.keyLabel)).toEqual(["C", "O", "Shift+X"]);
  });

  it("handles conjuncts, pre-base kars, Reph, Phala, and independent vowels", () => {
    const shokti = decomposeBijoyWord("শক্তি");
    expect(shokti[1].steps.map((s) => s.keyLabel)).toEqual(["D", "J", "G", "K"]);

    const orko = decomposeBijoyWord("অর্ক");
    expect(orko[0].steps.map((s) => s.keyLabel)).toEqual(["Shift+F"]);
    expect(orko[1].steps.map((s) => s.keyLabel)).toEqual(["J", "Shift+A"]);

    const pranto = decomposeBijoyWord("প্রান্ত");
    expect(pranto[0].steps.map((s) => s.keyLabel)).toEqual(["R", "Z", "F"]);
    expect(pranto[1].steps.map((s) => s.keyLabel)).toEqual(["B", "G", "K"]);

    const akash = decomposeBijoyWord("আকাশ");
    expect(akash[0].steps.map((s) => s.keyLabel)).toEqual(["G", "F"]);

    // Supports Shift+F + F equivalent for 'আ'
    const afterShiftF = resolveBijoyDeckHint({
      targetWord: "আকাশ",
      currentTyped: "অ",
      bijoyEvents: [{ key: "F", shiftKey: true }],
      detectedPipeline: "built-in-bijoy",
    });
    expect(afterShiftF.next?.code).toBe("KeyF");
    expect(afterShiftF.next?.shift).toBe(false);
    expect(afterShiftF.isTypo).toBe(false);
  });

  it("round-trips every Bangla corpus word through decomposeBijoyWord -> assembleBijoyKeystrokes", () => {
    const allWords = Object.values(banglaWords).flat();
    for (const word of allWords) {
      const steps = decomposeBijoyWord(word).flatMap((c) => c.steps);
      const events = steps.map(stepToBijoyEvent);
      const assembled = assembleBijoyKeystrokes(events);
      expect(assembled.output, `Mismatch for word: ${word}`).toBe(normalizeText(word));
    }
  });

  it("supports external Unicode fallback and flags typos cleanly", () => {
    const partialExt = resolveBijoyDeckHint({
      targetWord: "বাংলা",
      currentTyped: "ব",
      detectedPipeline: "external-unicode",
    });
    expect(partialExt.next?.code).toBe("KeyF");
    expect(partialExt.isTypo).toBe(false);

    const typoHint = resolveBijoyDeckHint({
      targetWord: "বাংলা",
      currentTyped: "ক",
      bijoyEvents: [{ key: "j", shiftKey: false }],
      detectedPipeline: "built-in-bijoy",
    });
    expect(typoHint.next?.code).toBe("Backspace");
    expect(typoHint.isTypo).toBe(true);
  });

  it("provides Avro phonetic next-key sequence hints", () => {
    const step1 = resolveAvroDeckHint({
      targetWord: "বাংলা",
      romanBuffer: "",
      currentTyped: "",
    });
    expect(step1.next?.code).toBe("KeyB");

    const step2 = resolveAvroDeckHint({
      targetWord: "বাংলা",
      romanBuffer: "b",
      currentTyped: "ব",
    });
    expect(step2.next?.code).toBe("KeyA");
  });

  it("treats valid mid-cluster kar/conjunct prefixes as partial rather than incorrect", () => {
    expect(isValidClusterPrefix("বা", "ব")).toBe(true);
    expect(isValidClusterPrefix("কো", "কে")).toBe(true);
    expect(isValidClusterPrefix("ক্তি", "ক")).toBe(true);
    expect(isValidClusterPrefix("ক্তি", "কি")).toBe(true);
    expect(isValidClusterPrefix("ক্তি", "ক্ত")).toBe(true);
    expect(isValidClusterPrefix("র্ম", "ম")).toBe(true);
    expect(isValidClusterPrefix("বা", "া")).toBe(false);
    expect(isValidClusterPrefix("বা", "গ")).toBe(false);

    const compared = compareGraphemes(["বা", "ং", "লা"], ["ব"], true);
    expect(compared[0].state).toBe("partial");
  });
});
