type TreeStatus = 'same' | 'added' | 'removed' | 'changed'

export interface TreeRow {
  readonly depth: number
  // A key, a position, or an element name.
  readonly label: string
  // Its own for each row, with the separator escaped; null for the root.
  readonly path: string | null
  readonly parent: string | null
  readonly status: TreeStatus
  // It opens a map or a list and holds nothing of its own.
  readonly isContainer: boolean
  readonly left?: string | undefined
  readonly right?: string | undefined
  // So that 1 becoming "1" reads as a change of type.
  readonly leftType?: string
  readonly rightType?: string
}

export interface StructureDiff {
  readonly rows: TreeRow[]
  // Rows past the cap: counted, and not handed back.
  readonly hiddenCount: number
  readonly stats: { added: number; removed: number; changed: number }
}
