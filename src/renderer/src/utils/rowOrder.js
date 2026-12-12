// The sidebar's manual order. The arithmetic is shared with the vault store,
// which is TypeScript now; this keeps the names the snippet store calls it by.
import { movedRows } from '../../../Shared/Ui/movedRows'
import { NEW_ROW_ORDER } from '../../../Shared/Ui/newRowOrder'
import { numberedRows } from '../../../Shared/Ui/numberedRows'
import { orderedRows } from '../../../Shared/Ui/orderedRows'
import { rowsWithOrder } from '../../../Shared/Ui/rowsWithOrder'

export const NEW_ENTRY_ORDER = NEW_ROW_ORDER
export const assignOrder = rowsWithOrder
export const reindex = numberedRows
export const moveWithin = movedRows
export const orderedBy = orderedRows

/**
 * A Pinia action that moves one row within its group. Both sidebar stores get
 * the same one: the arithmetic is identical and a second copy would drift.
 * @param {(state: object, group: string) => object[]|null} groupOf
 */
export const reorderAction = (groupOf) =>
  function reorder(group, from, to) {
    const list = groupOf(this, group)
    if (!list) return
    const moved = list[from]?.id ?? null
    const orders = new Map(moveWithin(list, from, to).map((e) => [e.id, e.order]))
    for (const entry of this.entries) {
      if (orders.has(entry.id)) entry.order = orders.get(entry.id)
    }
    this.persist()
    return moved
  }
