"use client";

import { useEffect, useRef, useState } from "react";
import { LuVolume2, LuVolumeX } from "react-icons/lu";
import { setSoundOptions, unlockSoundEngine } from "@/lib/sound";

interface SoundToggleProps {
  enabled: boolean;
  volume: number;
  onToggle: () => void;
  onVolumeChange: (v: number) => void;
}

export default function SoundToggle({
  enabled,
  volume,
  onToggle,
  onVolumeChange,
}: SoundToggleProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const effectiveVolume = enabled ? volume : 0;

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  function handleMuteToggle() {
    if (!enabled) {
      if (volume === 0) onVolumeChange(0.75);
      setSoundOptions({ volume: volume === 0 ? 0.75 : volume });
      unlockSoundEngine(true);
    }
    onToggle();
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <div className="h-8 flex items-center gap-1 px-1.5 rounded-full bg-bg border border-border">
        <button
          type="button"
          onClick={handleMuteToggle}
          title={enabled && volume > 0 ? "Mute keyboard sound" : "Unmute keyboard sound"}
          aria-label={enabled && volume > 0 ? "Mute keyboard sound" : "Enable keyboard sound"}
          aria-pressed={enabled && volume > 0}
          className={`w-6 h-6 flex items-center justify-center rounded-full transition-colors duration-150 cursor-pointer ${
            enabled && volume > 0
              ? "bg-surface-2 text-accent"
              : "text-text-dim hover:text-accent"
          }`}
        >
          {enabled && volume > 0 ? <LuVolume2 size={14} /> : <LuVolumeX size={14} />}
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Adjust keyboard sound volume"
          className="font-mono text-[11px] text-text-dim hover:text-text tabular-nums px-1.5 py-0.5 rounded-full cursor-pointer select-none"
        >
          {Math.round(effectiveVolume * 100)}%
        </button>
      </div>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-11 py-3 rounded-xl border border-border bg-surface flex flex-col items-center gap-2">
          <span className="font-mono text-[10px] text-text-dim tabular-nums select-none">
            {Math.round(effectiveVolume * 100)}%
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={effectiveVolume}
            aria-label="Keyboard sound volume"
            onChange={(e) => {
              const nextVol = Number(e.target.value);
              setSoundOptions({ volume: nextVol });
              onVolumeChange(nextVol);
              if (nextVol > 0 && !enabled) {
                unlockSoundEngine(true);
                onToggle();
              } else if (nextVol === 0 && enabled) {
                onToggle();
              }
            }}
            className="h-24 w-1.5 accent-[var(--accent)] cursor-pointer [writing-mode:vertical-lr] [direction:rtl]"
          />
        </div>
      )}
    </div>
  );
}
