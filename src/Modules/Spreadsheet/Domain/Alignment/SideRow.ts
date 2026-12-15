import type { ComparableRow } from '../Tolerance/TaggedCell'

export interface SideRow<TCell> {
  readonly index: number
  readonly compared: ComparableRow
  readonly shown: readonly TCell[]
  readonly key: string
}
