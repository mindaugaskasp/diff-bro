import type { ReorderRow } from './RowReorder'

// The slot a row lands in, counted in the list before the move as a drag
// counts it: one place down is two slots on.
const SLOT_OFFSETS: Readonly<Record<string, number>> = { ArrowUp: -1, ArrowDown: 2 }

function slotOf(pressed: KeyboardEvent, row: ReorderRow): number | null {
  const offset = pressed.altKey && row.index >= 0 ? SLOT_OFFSETS[pressed.key] : undefined
  return offset === undefined || row.index + offset < 0 ? null : row.index + offset
}

// Alt+Up and Alt+Down move a focused row one place in its list.
export function rowKeyMover(
  commit: (...moved: [string, number, number]) => void
): (pressed: KeyboardEvent, row: ReorderRow) => void {
  return (pressed, row) => {
    const onto = slotOf(pressed, row)
    if (onto === null) return
    pressed.preventDefault()
    commit(row.group, row.index, onto)
  }
}
