# BanglaType

A fast, Unicode-safe typing test for English and Bangla — Avro Phonetic and
Bijoy Bayanno keyboard modes — with grapheme-aware comparison, live WPM/CPM/
accuracy, a composite "Bangla Skill Score," per-user history, streaks, and a
mistake heatmap. Built with Next.js (App Router) + TypeScript + Tailwind.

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

## What's implemented vs. roadmap

**Implemented:** English/Avro/Bijoy input, time/word/practice/custom test
modes, Bangla category texts (general/office/exam/news/casual), live
WPM/CPM/accuracy, restart on Esc, copy-paste/context-menu blocking, mode
locking mid-test, dark/light theme, results screen with Bangla Skill
Score + rank, shareable result text, localStorage history + personal
bests + daily streak, mistake heatmap, weak-character-biased word
sampling.

**Not implemented (documented, not stubbed silently):** this app currently
persists everything client-side in `localStorage` — there is no account
system, server-side leaderboard, or multiplayer race. Wiring those up
would follow the project's Next.js skill conventions: Postgres + Drizzle
for history/leaderboard tables, Better Auth for accounts, and a WebSocket
(or a hosted realtime provider) for the multiplayer race mode. That's a
deliberate scope cut for this pass rather than a half-built backend.
