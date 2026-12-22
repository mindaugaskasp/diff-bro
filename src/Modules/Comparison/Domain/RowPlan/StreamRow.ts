export interface StreamRow {
  readonly status: 'same' | 'chg' | 'del' | 'ins'
  // Lines count from zero; null where a side has no line in the row.
  readonly leftLine: number | null
  readonly rightLine: number | null
}
