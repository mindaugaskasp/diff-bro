import { clampPreviewHeight } from './clampPreviewHeight'
import { PREVIEW_HEIGHT } from './previewHeight'
import { recordOf } from '../Record/recordOf'

// The height kept from last time, whatever was stored.
export function storedPreviewHeight(raw: string | null): number {
  try {
    const kept: unknown = JSON.parse(raw ?? '{}')
    return clampPreviewHeight(recordOf(kept)['height'] ?? PREVIEW_HEIGHT, Infinity)
  } catch {
    return PREVIEW_HEIGHT
  }
}
