import type { Size } from '../Domain/Size'

// What a window is shown of a picture: a preview, and the picture's own
// size in device pixels.
export interface ShownPicture extends Size {
  readonly previewUrl: string
}
