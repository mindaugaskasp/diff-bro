// Some lines of both sides still to be aligned: [start, end) on each.
export interface Region {
  readonly leftStart: number
  readonly leftEnd: number
  readonly rightStart: number
  readonly rightEnd: number
}

export interface SamePart {
  readonly kind: 'same'
  readonly leftStart: number
  readonly rightStart: number
  count: number
}

// Either count may be zero, a pure deletion or insertion; otherwise the
// lines pair by position, which puts a changed line beside its counterpart.
export interface DiffPart {
  readonly kind: 'diff'
  readonly leftStart: number
  leftCount: number
  readonly rightStart: number
  rightCount: number
}

export interface RegionPart extends Region {
  readonly kind: 'region'
}

export type Run = SamePart | DiffPart
export type AlignmentPart = Run | RegionPart
