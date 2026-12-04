---
version: alpha
name: BanglaType Instrument
description: Tactile hardware-instrument minimalism for Bangla & English typing telemetry.
colors:
  primary: "#F2F2F2"
  secondary: "#9A9A9A"
  tertiary: "#D97757"
  neutral: "#0A0A0A"
typography:
  h1:
    fontFamily: Geist Mono
    fontSize: 1.125rem
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body-md:
    fontFamily: Noto Sans Bengali
    fontSize: 1.5rem
    fontWeight: 500
    lineHeight: 1.85
    letterSpacing: "0em"
rounded:
  sm: 6px
  md: 11px
  lg: 16px
spacing:
  sm: 6px
  md: 16px
  lg: 24px
components:
  tray-outer:
    backgroundColor: "#0D0D0F"
    rounded: "{rounded.lg}"
    padding: 6px
  tray-inner:
    backgroundColor: "#141417"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    padding: 16px
  button-primary:
    backgroundColor: "{colors.tertiary}"
    textColor: "#FFFAF7"
    rounded: "{rounded.lg}"
    padding: 12px
---

## Overview

BanglaType uses a consistent **Recessed Architectural Tray** system across every screen: an outer recessed bezel (`#0D0D0F` in dark mode, `#EFECE7` in light mode) cradling an inner surface (`#141417` / `#FFFFFF`) with a sharp `1px` gradient border.

## Colors

- **Neutral (`#0A0A0A` dark / `#FAF9F7` light):** Canvas background.
- **Primary (`#F2F2F2` dark / `#201C1A` light):** High-contrast typing and telemetry text.
- **Tertiary (`#D97757` dark / `#C1633C` light):** Sole interactive accent for active pills, caret, primary actions, and key telemetry.

## Typography

- **Bangla Stage:** `Noto Sans Bengali` with `letter-spacing: 0` (`tracking-normal`) and `line-height: 1.85` so conjunct ligatures (`ক্ষ`, `জ্ঞ`, `্র`, `্য`) and tall vowel signs never break or clip.
- **Telemetry & Labels:** `Geist Mono` with `tabular-nums` so live WPM, countdown, and accuracy digits never jitter.

## Layout & Elevation

- Single unified recessed tray for Section 1 (Command Bar), Section 2 (Focus Typing Stage), Section 3 (4-Column Swiss Result Bento), and Section 4 (`/history` Analytics Bento).
- Sharp `1px` border gradients (`border-gradient-1px`) instead of heavy shadows or thick borders.
- Non-essential chrome dims gently while `status === "running"` for distraction-free typing.

## Do's and Don'ts

- **Do** use smooth `40–90ms` staggered slide-in transitions without bounce, respecting `prefers-reduced-motion`.
- **Don't** apply positive `letter-spacing` to Bangla text or use bouncy spring physics on UI pills.
