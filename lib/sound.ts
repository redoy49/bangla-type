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
let masterVolume = 0.75;

export function setSoundOptions(opts: { volume?: number }): void {
  if (typeof opts.volume === "number") {
    masterVolume = Math.max(0, Math.min(1, opts.volume));
  }
}

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  ensureSpriteLoaded(audioCtx);
  return audioCtx;
}

function runWithReadyContext(fn: (ctx: AudioContext) => void): void {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "running") {
    fn(ctx);
    return;
  }
  void ctx
    .resume()
    .then(() => {
      if (ctx.state === "running") fn(ctx);
    })
    .catch(() => {});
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
      .then((arr) => ctx.decodeAudioData(arr.slice(0))),
  ])
    .then(([cfg, decoded]) => {
      spriteConfig = cfg;
      spriteBuffer = decoded;
    })
    .catch(() => {
      // Allow retry if a transient fetch/decode failed
      loadingPromise = null;
    });
}

function playSpriteSlice(
  ctx: AudioContext,
  code?: string,
  gainScale = 1,
  playbackRate = 1
): boolean {
  if (!spriteBuffer || !spriteConfig) return false;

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
  if (playbackRate !== 1) {
    src.playbackRate.value = playbackRate;
  }

  const gain = ctx.createGain();
  gain.gain.value = masterVolume * gainScale;

  src.connect(gain);
  gain.connect(ctx.destination);
  src.start(ctx.currentTime, offsetSec, durationSec);
  return true;
}

function playSynthClick(ctx: AudioContext, freq: number): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.02);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.08 * masterVolume, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}

export function preloadSoundPack(): void {
  const ctx = getContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

/** Synchronously unlock Web Audio inside a click/keydown gesture and optionally preview a click. */
export function unlockSoundEngine(preview = false): void {
  runWithReadyContext((ctx) => {
    if (!preview) return;
    if (!playSpriteSlice(ctx, "KeyF", 0.9)) {
      playSynthClick(ctx, 200);
    }
  });
}

export function playKeyClick(code?: string): void {
  runWithReadyContext((ctx) => {
    if (!playSpriteSlice(ctx, code, 1)) {
      playSynthClick(ctx, 200);
    }
  });
}

export function playBackspaceClick(): void {
  runWithReadyContext((ctx) => {
    if (!playSpriteSlice(ctx, "Backspace", 0.92)) {
      playSynthClick(ctx, 165);
    }
  });
}

export function playWordCommit(): void {
  runWithReadyContext((ctx) => {
    if (!playSpriteSlice(ctx, "Backspace", 0.92)) {
      playSynthClick(ctx, 165);
    }
  });
}

export function playErrorTone(): void {
  runWithReadyContext((ctx) => {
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
    gain.gain.linearRampToValueAtTime(0.22 * masterVolume, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  });
}

/**
 * Plays a crisp mechanical switch fire sound directly from `/sounds/concatenated_audio.wav`
 * (key strike + subtle stabilizer thock) with slight pitch progression across combos.
 */
export function playArcadeHit(code?: string, combo = 1): void {
  runWithReadyContext((ctx) => {
    const rate = 1 + Math.min(0.16, Math.max(0, combo - 1) * 0.015);
    const playedKey = playSpriteSlice(ctx, code ?? "KeyJ", 1, rate);
    const playedThock = playSpriteSlice(ctx, "Space", 0.55, 1.04);
    if (!playedKey && !playedThock) {
      playSynthClick(ctx, 210);
    }
  });
}

/** Mechanical completion cadence (Enter -> Space) from `/sounds/concatenated_audio.wav`. */
export function playStageClear(): void {
  runWithReadyContext((ctx) => {
    if (!playSpriteSlice(ctx, "Enter", 0.95, 1)) {
      playSynthClick(ctx, 200);
    }
    window.setTimeout(() => {
      runWithReadyContext((c) => {
        if (!playSpriteSlice(c, "Space", 1, 1.05)) {
          playSynthClick(c, 225);
        }
      });
    }, 95);
  });
}
