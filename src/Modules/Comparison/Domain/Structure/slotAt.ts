import type { TreeRow } from './TreeRow'

// Where one row goes: the rows so far, and its place among them.
export interface Slot {
  readonly rows: TreeRow[]
  readonly label: string
  readonly path: string | null
  readonly parent: string | null
  readonly depth: number
}

// A label may hold the separator, in a Helm data block or a flattened
// property file, so it is escapeLabel and not joined raw: two rows sharing a
// path would share a key. The root's path is null, which no key can forge.
const escapeLabel = (label: string): string =>
  label.replaceAll('\\', '\\\\').replaceAll('.', String.raw`\.`)

// The slot of a child, one level below.
export function slotAt(slot: Slot, label: string): Slot {
  const path = slot.path === null ? escapeLabel(label) : `${slot.path}.${escapeLabel(label)}`
  return { rows: slot.rows, label, path, parent: slot.path, depth: slot.depth + 1 }
}
