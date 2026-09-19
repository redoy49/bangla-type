# BanglaType

A fast, Unicode-safe typing test for English and Bangla — Avro Phonetic and
Bijoy Bayanno keyboard modes — with grapheme-aware comparison, live WPM/CPM/
accuracy, a composite "Bangla Skill Score," per-user history, streaks, and a
mistake heatmap. Built with Next.js (App Router) + TypeScript + Tailwind,
[react-icons](https://react-icons.github.io/react-icons/) (Lucide set) for
iconography, and [Motion](https://motion.dev) for the sliding
segmented-control pills, icon micro-interactions, and page-entrance stagger.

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

`lib/sound.ts` synthesizes short click/error tones with the Web Audio API —
no audio files to host or license. Gated behind `settings.soundEnabled`
(off by default, toggled via the speaker icon next to the mode switcher):
a soft click on a correct keystroke, a distinct low tone when the
just-typed character doesn't match the target, a quieter click on
backspace, and a light tick on word commit (space). The `AudioContext` is
created lazily on first keystroke, which is itself a user gesture — no
separate "unlock audio" step needed.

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

## What's implemented vs. roadmap

**Implemented:** English/Avro/Bijoy input, time/word/practice/custom test
modes, Bangla category texts (general/office/exam/news/casual), live
WPM/CPM/accuracy, restart on Esc, copy-paste/context-menu blocking, mode
locking mid-test, dark/light theme, a Monkeytype-style sliding caret with a
fixed 3-line scroll window, synthesized keystroke/error sound feedback
(toggleable), results screen with a staggered count-up reveal + Bangla
Skill Score + rank, shareable result text, localStorage history + personal
bests + daily streak, mistake heatmap, weak-character-biased word
sampling, and two AdSense placements (results screen, history page) that
stay inert placeholders until a publisher ID is configured.

**Not implemented (documented, not stubbed silently):** this app currently
persists everything client-side in `localStorage` — there is no account
system, server-side leaderboard, or multiplayer race. Wiring those up
would follow the project's Next.js skill conventions: Postgres + Drizzle
for history/leaderboard tables, Better Auth for accounts, and a WebSocket
(or a hosted realtime provider) for the multiplayer race mode. That's a
deliberate scope cut for this pass rather than a half-built backend.
