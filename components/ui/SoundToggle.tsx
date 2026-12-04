"use client";

import { useEffect, useId } from "react";
import { LuSlidersHorizontal, LuVolume2, LuVolumeX } from "react-icons/lu";
import { unlockSoundEngine } from "@/lib/sound";

interface SoundToggleProps {
  enabled: boolean;
  volume: number;
  muteErrorTone: boolean;
  onToggle: () => void;
  onVolumeChange: (v: number) => void;
  onToggleErrorTone: () => void;
}

export default function SoundToggle({
  enabled,
  volume,
  muteErrorTone,
  onToggle,
  onVolumeChange,
  onToggleErrorTone,
}: SoundToggleProps) {
  const popoverId = useId();

  // Feature-detect Popover and Invoker Commands API before loading polyfills
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
      void import("@oddbird/popover-polyfill");
    }
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      void import("invokers-polyfill");
    }
  }, []);

  function handleMasterToggle() {
    const nextEnabled = !enabled;
    if (nextEnabled) {
      unlockSoundEngine(true);
    }
    onToggle();
  }

  return (
    <div className="relative flex items-center gap-1">
      <button
        type="button"
        onClick={handleMasterToggle}
        title={enabled ? "Keystroke sound ON (click to mute)" : "Keystroke sound OFF (click to enable)"}
        aria-label={enabled ? "Mute keystroke sound" : "Enable keystroke sound"}
        aria-pressed={enabled}
        className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors duration-150 cursor-pointer ${
          enabled
            ? "border-accent/35 bg-accent/15 text-accent hover:bg-accent/25"
            : "border-transparent bg-surface-2/70 text-text-dim hover:bg-surface-2 hover:text-accent"
        }`}
      >
        {enabled ? <LuVolume2 size={16} /> : <LuVolumeX size={16} />}
      </button>

      <button
        type="button"
        aria-label="Audio settings"
        title="Audio settings"
        {...({ commandfor: popoverId, command: "toggle-popover" } as Record<string, string>)}
        className="w-7 h-7 flex items-center justify-center rounded-full text-text-faint hover:bg-surface-2 hover:text-text transition-colors duration-150 cursor-pointer"
      >
        <LuSlidersHorizontal size={13} />
      </button>

      <div
        id={popoverId}
        {...({ popover: "auto" } as Record<string, string>)}
        className="mwg-popover fixed top-20 right-6 z-50 w-60 rounded-xl border border-border bg-surface p-4 shadow-xl shadow-black/40 text-xs text-text"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-mono uppercase tracking-wider text-text-faint text-[11px]">
              Audio Controls
            </span>
            <span className="font-mono text-accent">{enabled ? `${Math.round(volume * 100)}%` : "Muted"}</span>
          </div>

          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-text-dim">Keystroke sound</span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={handleMasterToggle}
              className="accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1.5 pt-1 border-t border-border">
            <span className="text-text-dim">Keystroke volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                const nextVol = Number(e.target.value);
                onVolumeChange(nextVol);
                if (!enabled && nextVol > 0) {
                  unlockSoundEngine(true);
                  onToggle();
                }
              }}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-2 pt-1 border-t border-border cursor-pointer">
            <span className="text-text-dim">Error thunk sound</span>
            <input
              type="checkbox"
              checked={!muteErrorTone}
              onChange={onToggleErrorTone}
              className="accent-[var(--accent)] cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
