import type { SideRow } from './SideRow'

export interface RowSides<TCell> {
  readonly left: readonly SideRow<TCell>[]
  readonly right: readonly SideRow<TCell>[]
}
