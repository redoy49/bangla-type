/**
 * WPM = (correct characters / 5) / minutes elapsed.
 * Dividing by 5 is the standard typing-test convention for "average word
 * length" so WPM is comparable across languages/word lengths.
 */
export function calculateWPM(correctCharacters: number, elapsedMs: number): number {
  if (elapsedMs <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return Math.round(correctCharacters / 5 / minutes);
}

/** Raw WPM counts all typed characters (correct + incorrect), not just correct ones. */
export function calculateRawWPM(totalTypedCharacters: number, elapsedMs: number): number {
  if (elapsedMs <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return Math.round(totalTypedCharacters / 5 / minutes);
}

export function calculateCPM(correctCharacters: number, elapsedMs: number): number {
  if (elapsedMs <= 0) return 0;
  const minutes = elapsedMs / 60000;
  return Math.round(correctCharacters / minutes);
}
