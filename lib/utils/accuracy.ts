export function calculateAccuracy(correctCharacters: number, totalTypedCharacters: number): number {
  if (totalTypedCharacters <= 0) return 100;
  return Math.round((correctCharacters / totalTypedCharacters) * 100 * 100) / 100;
}

export function calculateErrorRate(incorrectCharacters: number, totalTypedCharacters: number): number {
  if (totalTypedCharacters <= 0) return 0;
  return Math.round((incorrectCharacters / totalTypedCharacters) * 100 * 100) / 100;
}

/**
 * Consistency score: how stable WPM was across the test, expressed as
 * 100 - coefficient_of_variation (clamped to [0, 100]). Fed by per-second
 * WPM samples collected during the run.
 */
export function calculateConsistency(wpmSamples: number[]): number {
  if (wpmSamples.length < 2) return 100;
  const mean = wpmSamples.reduce((a, b) => a + b, 0) / wpmSamples.length;
  if (mean === 0) return 100;
  const variance =
    wpmSamples.reduce((sum, v) => sum + (v - mean) ** 2, 0) / wpmSamples.length;
  const stdDev = Math.sqrt(variance);
  const coefficientOfVariation = stdDev / mean;
  const consistency = 100 - coefficientOfVariation * 100;
  return Math.max(0, Math.min(100, Math.round(consistency)));
}
