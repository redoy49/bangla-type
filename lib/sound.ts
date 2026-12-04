"use client";

/**
 * Mechanical keyboard sound engine powered by `/sounds/concatenated_audio.wav`
 * and `/sounds/config.json` (per-key `KeyboardEvent.code` sprite timings),
 * with Web Audio fallback while loading and a soft low "thunk" for errors.
 */

interface SoundConfig {
  audio_file?: string;
  definitions: Record<string, { timing: Array<[number, number]> }>;
}

const FALLBACK_KEY_CODES = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL"];

let audioCtx: AudioContext | null = null;
let spriteBuffer: AudioBuffer | null = null;
let spriteConfig: SoundConfig | null = null;
let loadingPromise: Promise<void> | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  ensureSpriteLoaded(audioCtx);
  return audioCtx;
}

function ensureSpriteLoaded(ctx: AudioContext): void {
  if ((spriteBuffer && spriteConfig) || loadingPromise) return;
  loadingPromise = Promise.all([
    fetch("/sounds/config.json").then((r) => {
      if (!r.ok) throw new Error(`config HTTP ${r.status}`);
      return r.json() as Promise<SoundConfig>;
    }),
    fetch("/sounds/concatenated_audio.wav")
      .then((r) => {
        if (!r.ok) throw new Error(`audio HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr)),
  ])
    .then(([cfg, decoded]) => {
      spriteConfig = cfg;
      spriteBuffer = decoded;
    })
    .catch(() => {
      // Silent fallback to synth if assets fail to load
    });
}

function playSpriteKey(code?: string, gainValue = 0.75): boolean {
  const ctx = getContext();
  if (!ctx || !spriteBuffer || !spriteConfig) return false;

  const defs = spriteConfig.definitions;
  const resolvedCode =
    (code && defs[code] ? code : undefined) ??
    FALLBACK_KEY_CODES[Math.floor(Math.random() * FALLBACK_KEY_CODES.length)];
  const entry = defs[resolvedCode];
  const slice = entry?.timing?.[0];
  if (!slice) return false;

  const [startMs, endMs] = slice;
  const offsetSec = Math.max(0, startMs / 1000);
  const durationSec = Math.max(0.02, (endMs - startMs) / 1000);

  const src = ctx.createBufferSource();
  src.buffer = spriteBuffer;

  const gain = ctx.createGain();
  gain.gain.value = gainValue;

  src.connect(gain);
  gain.connect(ctx.destination);
  src.start(ctx.currentTime, offsetSec, durationSec);
  return true;
}

function playFallbackClick(freq: number): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.02);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.06, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}

export function preloadSoundPack(): void {
  getContext();
}

export function playKeyClick(code?: string): void {
  if (!playSpriteKey(code, 0.75)) {
    playFallbackClick(200);
  }
}

export function playBackspaceClick(): void {
  if (!playSpriteKey("Backspace", 0.7)) {
    playFallbackClick(165);
  }
}

export function playWordCommit(): void {
  if (!playSpriteKey("Backspace", 0.7)) {
    playFallbackClick(165);
  }
}

export function playErrorTone(): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(165, now);
  osc.frequency.exponentialRampToValueAtTime(68, now + 0.08);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(340, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}
