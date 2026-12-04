import { describe, it, expect } from "vitest";
import { BANGLA_FONT_OPTIONS, ENGLISH_FONT_OPTIONS, resolveTypingFontFamily } from "../lib/fonts";

describe("Font lab options & resolver", () => {
  it("exposes all 4 Bangla fonts including SolaimanLipi first", () => {
    expect(BANGLA_FONT_OPTIONS.map((f) => f.value)).toEqual([
      "solaimani",
      "noto",
      "siliguri",
      "serif",
    ]);
  });

  it("exposes all 4 English fonts", () => {
    expect(ENGLISH_FONT_OPTIONS.map((f) => f.value)).toEqual([
      "roboto-mono",
      "jetbrains-mono",
      "geist-mono",
      "roboto",
    ]);
  });

  it("resolves CSS custom properties per language and fallback", () => {
    expect(resolveTypingFontFamily("bangla", "solaimani", "roboto")).toBe(
      "var(--font-bangla-solaimani)"
    );
    expect(resolveTypingFontFamily("english", "solaimani", "jetbrains-mono")).toBe(
      "var(--font-english-jetbrains)"
    );
  });
});
