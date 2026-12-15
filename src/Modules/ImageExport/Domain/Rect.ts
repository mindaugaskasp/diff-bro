export interface Size {
  readonly width: number
  readonly height: number
}

// An area of a page, in its own pixels.
export interface Rect extends Size {
  readonly x: number
  readonly y: number
}
