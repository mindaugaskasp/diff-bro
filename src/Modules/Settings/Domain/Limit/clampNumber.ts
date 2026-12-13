// A stated number between two ends, or the fallback where it is none.
export function clampNumber<TFallback extends number | null>(
  ...[stated, fallback, min, max]: [unknown, TFallback, number, number]
): number | TFallback {
  const held = Number(stated)
  return Number.isFinite(held) ? Math.min(Math.max(held, min), max) : fallback
}
