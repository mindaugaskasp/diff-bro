import type { Size } from './Size'
// An area of a page, in its own pixels.
export interface Rect extends Size {
  readonly x: number
  readonly y: number
}
