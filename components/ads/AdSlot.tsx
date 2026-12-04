"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  /** AdSense ad unit slot ID (from your AdSense dashboard). */
  slot: string;
  format?: "auto" | "horizontal" | "rectangle";
  className?: string;
  /** Reserved space in px before the ad populates, to avoid layout shift. */
  minHeight?: number;
}

const CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;

/**
 * A single AdSense placement, deliberately kept visually distinct from the
 * rest of the UI (neutral border, small "Advertisement" label, reserved
 * height) so it never gets mistaken for interactive app content.
 *
 * Renders a neutral placeholder — same size, same spot — until
 * NEXT_PUBLIC_ADSENSE_CLIENT_ID is configured, so the layout looks and
 * behaves identically before and after real ads are wired in. The AdSense
 * loader script itself is included once in the root layout, also gated on
 * that same env var.
 */
export default function AdSlot({ slot, format = "auto", className = "", minHeight = 250 }: AdSlotProps) {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!CLIENT_ID || pushedRef.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // Loader script not ready yet, or blocked by an ad blocker — fail
      // silently. The reserved min-height keeps layout stable either way.
    }
  }, []);

  if (!CLIENT_ID) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl border border-dashed border-border bg-surface/40 px-4 text-center text-text-faint text-xs uppercase tracking-wider ${className}`}
        style={{ minHeight }}
        aria-hidden
      >
        Ad space reserved
      </div>
    );
  }

  return (
    <div className={className}>
      <span className="block mb-1.5 text-[10px] uppercase tracking-wider text-text-faint">Advertisement</span>
      <ins
        className="adsbygoogle block"
        style={{ display: "block", minHeight }}
        data-ad-client={CLIENT_ID}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}
