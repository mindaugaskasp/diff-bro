// The suffixes' common-subsequence lengths.
export interface SuffixTable {
  readonly left: readonly string[]
  readonly right: readonly string[]
  readonly lengthAt: (row: number, column: number) => number
}
