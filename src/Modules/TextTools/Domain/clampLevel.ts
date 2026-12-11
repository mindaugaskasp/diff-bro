const DEEPEST = 6

export function clampLevel(level = 1): number {
  return Math.min(DEEPEST, Math.max(1, level))
}
