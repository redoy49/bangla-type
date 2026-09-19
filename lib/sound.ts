"use client";

/**
 * Lightweight keystroke sound feedback, synthesized with the Web Audio API
 * rather than shipping audio files — keeps the bundle small and works
 * offline. Volumes are kept low (soft click, not a loud "ding") so it reads
 * as a subtle mechanical-keyboard texture rather than a notification sound.
 *
 * The AudioContext is created lazily on first use. Browsers require a user
 * gesture to start/resume audio playback; every call site here is invoked
 * from inside a keydown handler, which counts as one, so this "just works"
 * without a separate unlock step.
 */

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, durationMs: number, type: OscillatorType, gainPeak: number) {
  const ctx = getContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;

  const now = ctx.currentTime;
  const durationSec = durationMs / 1000;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playKeyClick(): void {
  playTone(520 + Math.random() * 40, 35, "square", 0.05);
}

export function playBackspaceClick(): void {
  playTone(300, 30, "square", 0.045);
}

export function playErrorTone(): void {
  playTone(160, 90, "sawtooth", 0.05);
}

export function playWordCommit(): void {
  playTone(640, 25, "sine", 0.035);
}
