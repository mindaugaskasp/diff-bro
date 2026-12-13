// One shot of a view taller than its pane.
export interface CaptureSlice {
  // Where the view is scrolled to before the shot.
  readonly scrollTop: number
  // How far under the pane's top the kept part starts.
  readonly offsetY: number
  readonly height: number
}

export interface SlicePlan {
  readonly slices: CaptureSlice[]
  // The view ran past the most a picture may be tall.
  readonly isTruncated: boolean
}
