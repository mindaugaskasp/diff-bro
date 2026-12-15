import { PREVIEW_HEIGHT } from './previewHeight'
import { PREVIEW_MIN_HEIGHT } from './previewMinHeight'

// The editor above keeps three tenths of the column at least.
const MAX_SHARE = 0.7

// A preview height as asked, inside what the column it shares with the
// editor allows.
export function clampPreviewHeight(asked: unknown, space: number): number {
  const height = Math.round(Number(asked))
  if (!Number.isFinite(height)) return PREVIEW_HEIGHT
  const most = Math.max(PREVIEW_MIN_HEIGHT, Math.floor(space * MAX_SHARE))
  return Math.max(PREVIEW_MIN_HEIGHT, Math.min(most, height))
}
