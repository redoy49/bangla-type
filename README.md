# BanglaType

**Live App:** https://bangla-type-phi.vercel.app/

A fast, Unicode-safe typing test and beginner arcade trainer for **English**, **Bangla Avro Phonetic**, and **Bangla Bijoy Bayanno** — featuring grapheme-aware comparison, live WPM/CPM/accuracy, a synchronized live mechanical keyboard deck, an interactive `/learn` alphabet shooter, signed global leaderboards (`/leaderboard`), 1v1 races (`/race/[id]`), and local analytics (`/history`). Built with Next.js (App Router), TypeScript, Tailwind CSS, [react-icons](https://react-icons.github.io/react-icons/), and [Motion](https://motion.dev).

## Key Routes

- [`/`](https://bangla-type-phi.vercel.app/) — English, Avro & Bijoy typing speed tests (`Time`, `Words`, `Exam`, `Daily`, `Practice`, `Custom`) with live keystep deck and ghost caret.
- [`/learn`](https://bangla-type-phi.vercel.app/learn) — Gamified falling-alphabet trainer (`Cosmic Orbs` / `Daylight Paper` / `Sonar Radar` modes) with a live Beginner Coach sidebar, stage cheat sheet, and weak-letter drills.
- [`/leaderboard`](https://bangla-type-phi.vercel.app/leaderboard) — Signed global leaderboard (`15s`, `30s`, `60s`, `1m`, `3m`, `5m` tabs).
- [`/history`](https://bangla-type-phi.vercel.app/history) — Local test history, personal bests, streaks, and mistake heatmap.

## Getting started

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. `pnpm lint` and `pnpm exec tsc --noEmit` should
both pass clean.

## Architecture

Three independent layers, kept deliberately separate so UI, input-mode
logic, and scoring never bleed into each other:

```
lib/engines/
  graphemeEngine.ts   Unicode grapheme splitting (Intl.Segmenter) + NFC
                       normalization + grapheme-safe comparison. Nothing
                       else in the app is allowed to index into Bangla
                       text directly.
  avroEngine.ts        Roman buffer -> Bangla phonetic transliteration
                       (greedy longest-match tokenizer + auto-jukto
                       assembly).
  bijoyEngine.ts       Direct key -> glyph map (+ shift layer) with the
                       pre-base vowel-sign reorder classical Bijoy needs.
  coreEngine.ts        Language-independent test state math: WPM/CPM/
                       accuracy/error-rate, given only grapheme arrays.
lib/
  wordGenerator.ts     Random word sampling, incl. weak-character bias.
  skillScore.ts        Composite "Bangla Skill Score" + rank.
  storage.ts           localStorage-backed history/streak/settings.
hooks/useTypingTest.ts  React glue: wires the engines to state, keeps
                       hot-path buffers in refs, throttles stats via rAF.
components/            Presentational only — no typing logic lives here.
```

### Why grapheme-safe matters

A single visual Bangla character like `ক্ষ` (ক + ্ + ষ) or `কি` (ক + ি) is
multiple Unicode code points. Comparing by JS string index or code point
breaks conjuncts and kars apart and produces false mismatches. Every
comparison in this app goes through `graphemeEngine.ts`, which segments with
`Intl.Segmenter(locale, { granularity: "grapheme" })` after NFC
normalization, with a manual combining-mark-aware fallback for environments
without `Intl.Segmenter`.

### Avro engine design

The Roman keystroke buffer (not the Bangla output) is the source of truth
for the word currently being typed. Every keystroke — including
backspace — re-transliterates the whole buffer from scratch:

```
keydown -> buffer.push(char) -> transliterate(buffer) -> render
backspace -> buffer.pop() -> transliterate(buffer) -> render
```

This makes "backspace in the middle of a phonetic sequence" trivially
correct — there's no separate undo-transliteration path to get wrong.
Consecutive consonants with no vowel between them auto-join with hasanta
(্) to form jukto-borno (`k` + `t` → ক্ত), matching the example in the spec.

**Known limitation:** this is a well-structured, extensible *subset* of
Avro's rules (vowels, consonants, common conjunct shortcuts like `kkh`/`gy`
→ ক্ষ/জ্ঞ), not a byte-for-byte port of OmicroLab's engine. Real Bangla
spelling has lexical exceptions no pure phonetic mapping can resolve
without a dictionary (e.g. "bangla" conventionally uses anusvara ং, not a
ঙ+consonant ligature) — real Avro also leans on a large exception
dictionary for these. New patterns can be added to `PATTERNS` in
`avroEngine.ts` without touching the assembly logic.

### Bijoy engine design

Bijoy is a direct key→glyph lookup (no phonetic buffer). The one real
complication: classical Bijoy types the ি (i-kar) key *before* its
consonant (a holdover from the legacy ASCII-font rendering order), but
Unicode requires it stored *after* the consonant. `bijoyEngine.ts` buffers
that pending pre-base glyph and reorders it once the next consonant key
arrives — verified directly: `type("f","k") === "কি"` regardless of
press order.

**Known limitation:** the exact key table is a best-effort standard
Bijoy Bayanno mapping; verify against an authoritative Bijoy reference
before relying on it for punctuation/rare keys in a certification context.

## Caret and scroll window

The caret is not part of the text flow — it's an absolutely-positioned
overlay (`components/typing/Caret.tsx`) whose `transform` is measured off an
invisible zero-width marker rendered at the true caret position, so it can
glide between characters with a CSS transition instead of popping via
layout reflow. The blink is restarted (not remounted) on every keystroke by
toggling the CSS animation off/on in place, which is what makes it read as
solid while typing and only blink once you pause, without ever breaking the
slide transition mid-motion.

`TypingArea` shows a fixed 3-line window (not a clipped max-height): the
word-flow content sits in an inner track that translates vertically as the
caret crosses line boundaries, keeping one line of look-behind context
visible above the current line — the caret rides along with it since it's
positioned relative to that same track. Line height is measured from
computed styles rather than hardcoded, so it stays correct across the
Bangla and English/mono fonts.

## Sound feedback

`lib/sound.ts` plays recorded mechanical switch slices from
`public/sounds/concatenated_audio.wav` (`public/sounds/config.json`) via the Web
Audio API (with a lightweight synthesized fallback while loading and a low error
tone on mismatches). Controlled globally by the speaker + volume slider (`SoundToggle`).

## AdSense

`components/ads/AdSlot.tsx` renders either a real `<ins class="adsbygoogle">`
unit or a neutral "Ad space reserved" placeholder of the same size,
depending on whether `NEXT_PUBLIC_ADSENSE_CLIENT_ID` is set (copy
`.env.local.example` to `.env.local` and fill in your publisher ID to go
live — the loader script in `app/layout.tsx` is gated on the same
variable). Placements are deliberately restricted to two low-risk spots:
below the Restart/Share buttons on the finished-test results screen, and
below the recent-tests table on `/history` — never inside or adjacent to
the `TypingArea`, and never while a test is running.

## Performance choices

- Hot-path buffers (roman phonetic buffer, backspace count, mistake map,
  WPM samples, start time) live in `useRef`, never `useState` — mutating
  them causes zero re-renders.
- The character grid updates once per keystroke (unavoidable for live
  feedback) but stats (WPM/accuracy/consistency, an O(n) scan) recompute
  on a throttled `requestAnimationFrame` loop (~4/sec), not per keystroke.
- The word list is generated once per test and only ever appended to
  (never rebuilt) when a time-based test runs low.
- `React.memo` on the per-word renderer avoids re-rendering committed
  words as the current word changes.

## Implemented features

- **Typing Modes (`/`):** English, Avro Phonetic, and Bijoy Bayanno input across `Time` (`15s/30s/60s`), `Words`, `Exam` (`1m/3m/5m`), `Daily`, `Practice`, and `Custom` modes with word-aligned WPM/CPM, true keystroke accuracy, ghost caret, and live `LiveKeyboardDeck` step hints (`lib/engines/banglaKeySequence.ts`).
- **Gamified Alphabet Trainer (`/learn`):** 6 progressive stages (`Foundation`, `Core Letters`, `Nukta & Digits`, `Vowel Kars`, `Conjuncts`, `Endless Survival`) plus `Weak Drill`, dual canvas modes (`Cosmic Orbs` / `Daylight Paper` & `Sonar Radar`), live target breakdown, cheat sheet, weak-letters tracker, and `public/sounds` mechanical SFX (`lib/arcade/`).
- **Leaderboards & 1v1 Races:** HMAC-signed leaderboard sessions (`app/api/leaderboard/`) and 1v1 race rooms (`app/api/race/`).
- **Analytics & UX:** Dark/Light themes, Monkeytype-style smooth caret, local history + personal bests + daily streaks, and weak-character drill biases.
