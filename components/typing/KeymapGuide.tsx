"use client";

import type { KeyboardMode } from "@/lib/types";

interface KeymapGuideProps {
  mode: KeyboardMode;
}

const BIJOY_ROWS: Array<Array<{ key: string; base: string; shift?: string }>> = [
  [
    { key: "Q", base: "ঙ", shift: "ং" },
    { key: "W", base: "য", shift: "য়" },
    { key: "E", base: "ড", shift: "ঢ" },
    { key: "R", base: "প", shift: "ফ" },
    { key: "T", base: "ট", shift: "ঠ" },
    { key: "Y", base: "চ", shift: "ছ" },
    { key: "U", base: "জ", shift: "ঝ" },
    { key: "I", base: "হ", shift: "ঞ" },
    { key: "O", base: "গ", shift: "ঘ" },
    { key: "P", base: "ড়", shift: "ঢ়" },
  ],
  [
    { key: "A", base: "ৃ", shift: "র্" },
    { key: "S", base: "ু", shift: "ূ" },
    { key: "D", base: "ি", shift: "ী" },
    { key: "F", base: "া", shift: "অ" },
    { key: "G", base: "্", shift: "।" },
    { key: "H", base: "ব", shift: "ভ" },
    { key: "J", base: "ক", shift: "খ" },
    { key: "K", base: "ত", shift: "থ" },
    { key: "L", base: "দ", shift: "ধ" },
  ],
  [
    { key: "Z", base: "্র", shift: "্য" },
    { key: "X", base: "ও", shift: "ৗ" },
    { key: "C", base: "ে", shift: "ৈ" },
    { key: "V", base: "র", shift: "ল" },
    { key: "B", base: "ন", shift: "ণ" },
    { key: "N", base: "স", shift: "ষ" },
    { key: "M", base: "ম", shift: "শ" },
    { key: "\\", base: "ৎ", shift: "ঃ" },
    { key: "7", base: "৭", shift: "ঁ" },
  ],
];

const AVRO_TIPS = [
  { label: "Vowels", items: "o=অ, a=আ/া, i=ই/ি, I/ee=ঈ/ী, u=উ/ু, U=ঊ/ূ, rri=ঋ/ৃ, e=এ/ে, OI=ঐ/ৈ, O=ও/ো, OU=ঔ/ৌ" },
  { label: "Conjuncts", items: "Consonants auto-join (kt=ক্ত, ntr=ন্ত্র). Special: kkh/kx=ক্ষ, gg/jn=জ্ঞ, ng=ং (bangla→বাংলা), Ng=ঙ, NG=ঞ" },
  { label: "Phala & Reph", items: "w after consonant=্ব (swadhin→স্বাধীন), y/Z after consonant=্য, rr before consonant=র্ (orrko→অর্ক)" },
  { label: "Signs & Digits", items: ".=। (dari), ^=ঁ (ca^d→চাঁদ), :=ঃ, $=৳, 0-9=০-৯, t``=ৎ, ` separates letters (am`ra→আমরা)" },
];

export default function KeymapGuide({ mode }: KeymapGuideProps) {
  if (mode === "english") return null;

  return (
    <div className="rounded-xl border border-border bg-surface/80 p-4 text-xs flex flex-col gap-3">
      {mode === "bijoy" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-text-dim">
            <span className="font-semibold text-text">Bijoy Bayanno Layout Reference</span>
            <span>
              Pre-kar before consonant: <code className="text-accent">d</code>=ি,{" "}
              <code className="text-accent">c</code>=ে,{" "}
              <code className="text-accent">C</code>=ৈ · Link{" "}
              <code className="text-accent">g</code>+vowel=স্বরবর্ণ (e.g.{" "}
              <code className="text-accent">g+f</code>=আ,{" "}
              <code className="text-accent">j+g+N</code>=ক্ষ)
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            {BIJOY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex flex-wrap gap-1.5">
                {row.map((k) => (
                  <div
                    key={k.key}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-border bg-surface-2/70"
                  >
                    <span className="font-mono text-[11px] text-text-faint">{k.key}</span>
                    <span className="text-sm font-medium text-text" style={{ fontFamily: "var(--font-bangla)" }}>
                      {k.base}
                    </span>
                    {k.shift && (
                      <span className="text-xs text-accent" style={{ fontFamily: "var(--font-bangla)" }}>
                        {k.shift}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="font-semibold text-text">Avro Phonetic Quick Guide</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {AVRO_TIPS.map((t) => (
              <div key={t.label} className="rounded-lg bg-surface-2/60 border border-border/70 p-2.5">
                <div className="font-semibold text-accent mb-0.5">{t.label}</div>
                <div className="text-text-dim leading-relaxed">{t.items}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
