# BanglaType

Live app: [bangla-types.vercel.app](https://bangla-types.vercel.app/)

BanglaType is a typing speed test and alphabet trainer for English, Bangla Avro Phonetic, and Bangla Bijoy Bayanno. I built it with Next.js (App Router), TypeScript, Tailwind CSS, Motion, and React Icons because most typing sites either ignore Bangla entirely or break on Unicode conjuncts and vowel signs.

## What is in the app

- [`/`](https://bangla-types.vercel.app/) runs typing tests for English, Avro, and Bijoy across Time (15s, 30s, 60s), Words, Exam (1m, 3m, 5m), Daily, Practice, and Custom modes, with a live keyboard deck and ghost caret.
- [`/learn`](https://bangla-types.vercel.app/learn) is a falling-alphabet trainer with six stages (Foundation, Core Letters, Nukta and Digits, Vowel Kars, Conjuncts, Endless Survival) plus a weak-letter drill mode, three visual themes (Cosmic Orbs, Daylight Paper, Sonar Radar), a stage cheat sheet, and live coach hints.
- [`/leaderboard`](https://bangla-types.vercel.app/leaderboard) shows global scores backed by HMAC-signed sessions (`app/api/leaderboard/`), split across `15s`, `30s`, `60s`, `1m`, `3m`, and `5m` tabs.
- [`/race/[id]`](https://bangla-types.vercel.app/) hosts 1v1 typing races (`app/api/race/`).
- [`/history`](https://bangla-types.vercel.app/history) stores local test history, personal bests, daily streaks, and a mistake heatmap in `localStorage`.

## Getting started

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`. To run checks locally:

```bash
pnpm test
pnpm lint
pnpm exec tsc --noEmit
```

## Architecture

The typing logic, input-mode engines, and UI live in separate layers so rendering never gets tangled up with keystroke math:

```text
lib/engines/
  graphemeEngine.ts     Unicode grapheme splitting (Intl.Segmenter), NFC
                        normalization, and grapheme-safe comparison.
  avroEngine.ts         Roman buffer to Bangla phonetic transliteration
                        (greedy longest-match tokenizer + auto-jukto assembly).
  bijoyEngine.ts        Direct key-to-glyph map (with shift layer) and
                        pre-base vowel-sign reordering.
  coreEngine.ts         Language-independent WPM, CPM, accuracy, and error math.
lib/
  wordGenerator.ts      Word sampling with optional weak-character bias.
  skillScore.ts         Composite Bangla Skill Score and rank calculation.
  storage.ts            localStorage persistence for history, streaks, settings.
  sound.ts              Web Audio API mechanical switch playback + fallback tone.
hooks/
  useTypingTest.ts      Connects the engines to React state and throttles stats.
components/             Presentational UI only; no typing logic lives here.
```

### Why grapheme-safe comparison matters

A single visual Bangla character like `ক্ষ` (`ক` + `্` + `ষ`) or `কি` (`ক` + `ি`) spans multiple Unicode code points. If you compare text by JavaScript string index or code point, conjuncts and vowel signs split apart and trigger false errors. Every comparison in the app goes through `graphemeEngine.ts`, which normalizes to NFC and segments text with `Intl.Segmenter(locale, { granularity: "grapheme" })`, with a combining-mark fallback when `Intl.Segmenter` is unavailable.

### How the Avro engine works

In Avro mode, the Roman keystroke buffer is the source of truth for the word currently being typed, not the rendered Bangla string. Every keystroke and backspace re-transliterates the buffer from scratch:

```text
keydown   -> buffer.push(char) -> transliterate(buffer) -> render
backspace -> buffer.pop()      -> transliterate(buffer) -> render
```

Recomputing from the buffer avoids a separate undo path when you press backspace in the middle of a phonetic sequence. Consecutive consonants without a vowel between them join automatically with hasanta (`্`) to form conjuncts (`k` + `t` becomes `ক্ত`).

This is a clean subset of Avro's rules rather than a full port of OmicroLab's engine. Bangla spelling has lexical exceptions that a pure phonetic mapper cannot guess without a dictionary (for example, "bangla" uses anusvara `ং` rather than a `ঙ` ligature). New mappings can be added to `PATTERNS` in `lib/engines/avroEngine.ts` without touching the assembly logic.

### How the Bijoy engine works

Bijoy uses a direct key-to-glyph lookup instead of a phonetic buffer. The main quirk is classical Bijoy's vowel order: you type `ি` (i-kar) before its consonant, which comes from legacy ASCII font rendering, while Unicode stores `ি` after the consonant. `lib/engines/bijoyEngine.ts` holds that pending pre-base glyph and reorders it once the next consonant arrives, so typing `f` then `k` produces `কি`.

The key table covers the standard Bijoy Bayanno layout, though punctuation and rare keys should be checked against an official reference if you need strict certification parity.

## Caret and scroll window

The caret (`components/typing/Caret.tsx`) is an absolutely positioned overlay rather than an inline element in the text flow. Its `transform` tracks an invisible zero-width marker at the active character, so it glides between characters with a CSS transition instead of snapping on layout reflow. On each keystroke, the blink animation restarts in place so the caret stays solid while you type and blinks only when you pause.

`TypingArea` renders a fixed three-line viewport. The word track translates vertically as the caret moves across line breaks, keeping one line of context above the active line. Line height is read from computed styles so scrolling stays aligned across both Bangla and English monospace fonts.

## Performance notes

- Hot-path buffers (the Roman phonetic buffer, backspace count, mistake map, WPM samples, and start timestamp) live in `useRef` instead of `useState` so keystrokes do not trigger extra React re-renders.
- The character grid updates once per keystroke for immediate visual feedback, while WPM, accuracy, and consistency recalculate on a `requestAnimationFrame` loop throttled to roughly four times per second.
- Word lists are generated once per test and appended to in place if a timed test runs long.
- Per-word components are wrapped in `React.memo` so already-committed words do not re-render while you type the current word.
