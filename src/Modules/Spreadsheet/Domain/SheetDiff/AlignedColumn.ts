// `left` and `right` index into that side's own rows; null means the column is absent there.
export interface AlignedColumn {
  readonly left: number | null
  readonly right: number | null
  readonly name: string
}
