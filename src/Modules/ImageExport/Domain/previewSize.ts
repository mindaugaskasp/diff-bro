import { MAX_PREVIEW_HEIGHT } from './maxPreviewHeight'
import type { Size } from './Rect'

// The size a preview is shown at, in the picture's own proportions, or
// null where the picture is small enough to show as it is.
export function previewSize({ width, height }: Size, max = MAX_PREVIEW_HEIGHT): Size | null {
  const isShown = width > 0 && height > max
  return isShown ? { width: Math.max(1, Math.round((width * max) / height)), height: max } : null
}
