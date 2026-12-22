import type { LineRange } from '../Domain/Line/LineRange'

export interface Starts {
  readonly lineRangeFor: (line: number) => LineRange | null
  readonly start: () => void
  readonly startLine: (line: number) => void
  // The way it ran last: whole, or up to the same line.
  readonly runAgain: () => void
}
