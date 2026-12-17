import type { Size } from './Rect'

// The size a preview is shown at, in the picture's own proportions, or
// null where the picture is small enough to show as it is.
export function previewSize({ width, height }: Size, most: Size): Size | null {
  const scale = Math.min(most.width / width, most.height / height)
  const isShrunk = width > 0 && height > 0 && scale < 1
  if (!isShrunk) return null
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  }
}
