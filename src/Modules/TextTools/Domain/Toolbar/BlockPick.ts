export interface BlockPick {
  // An offset into the inserted block, and how much of it to leave selected.
  readonly offset: number
  readonly length: number
}
