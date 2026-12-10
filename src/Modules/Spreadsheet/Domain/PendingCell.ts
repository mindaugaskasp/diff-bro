// One <c> element as it is being read.
export interface PendingCell {
  type: string
  column: number
  // NaN where the cell names no style.
  style: number
  raw: string
  inlineText: string
  formula: string
  // Null unless the formula is a shared one.
  sharedGroup: string | null
  isMaster: boolean
}
