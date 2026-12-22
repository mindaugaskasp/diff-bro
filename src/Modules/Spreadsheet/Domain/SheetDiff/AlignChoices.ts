import type { Tolerance } from './Tolerance'

export interface AlignChoices {
  readonly tolerance?: Tolerance | null | undefined
  // The column whose value pairs a removed row with an added one.
  readonly keyColumn?: number | undefined
  // Past this many row pairs the rows align by position.
  readonly maxProduct?: number | undefined
}
