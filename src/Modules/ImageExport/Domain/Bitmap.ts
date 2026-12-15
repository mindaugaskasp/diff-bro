import type { Size } from './Rect'

// A picture as raw rows of four bytes a pixel, top to bottom, in device
// pixels.
export interface Bitmap extends Size {
  readonly rows: Uint8Array
}
