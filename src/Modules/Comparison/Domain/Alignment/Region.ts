// Some lines of both sides still to be aligned: [start, end) on each.
export interface Region {
  readonly leftStart: number
  readonly leftEnd: number
  readonly rightStart: number
  readonly rightEnd: number
}
