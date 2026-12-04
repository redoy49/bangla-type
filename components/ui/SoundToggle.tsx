"use client";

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
  const effectiveVolume = enabled ? volume : 0;

  function handleMuteToggle() {
    if (!enabled) {
      if (volume === 0) onVolumeChange(0.75);
      setSoundOptions({ volume: volume === 0 ? 0.75 : volume });
      unlockSoundEngine(true);
    }
    onToggle();
  }

  return (
    <div className="h-9 flex items-center gap-2 px-2 rounded-full bg-surface-2/70 border border-border/70 shrink-0">
      <button
        type="button"
        onClick={handleMuteToggle}
        title={enabled && volume > 0 ? "Mute keyboard sound" : "Unmute keyboard sound"}
        aria-label={enabled && volume > 0 ? "Mute keyboard sound" : "Enable keyboard sound"}
        aria-pressed={enabled && volume > 0}
        className={`w-6 h-6 flex items-center justify-center rounded-full transition-colors duration-150 cursor-pointer ${
          enabled && volume > 0
            ? "bg-accent/15 text-accent hover:bg-accent/25"
            : "text-text-dim hover:text-accent"
        }`}
      >
        {enabled && volume > 0 ? <LuVolume2 size={14} /> : <LuVolumeX size={14} />}
      </button>

      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={effectiveVolume}
        aria-label="Keyboard sound volume"
        title={`Volume: ${Math.round(effectiveVolume * 100)}%`}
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
        className="w-16 sm:w-20 h-1 accent-[var(--accent)] cursor-pointer"
      />

      <span className="font-mono text-[11px] text-text-dim tabular-nums w-8 text-right pr-1 select-none">
        {Math.round(effectiveVolume * 100)}%
      </span>
    </div>
  );
}
