import { alignSheetRows } from './alignSheetRows'
import { headerPairing } from './headerPairing'
import { rowEntryOf } from './rowEntryOf'
import type { Sheet } from './Sheet'
import type { DiffChoices, SheetDiff } from './SheetDiff'
import { sheetStateOf } from './sheetStateOf'
import { TolerancePolicy } from './TolerancePolicy'
import { totalsOf } from './totalsOf'

// Diffs two sheets of one name: pairs their columns, aligns their rows, and rolls
// the changes up.
export class SheetDiffFactory {
  private readonly policy: TolerancePolicy

  public constructor(private readonly choices: DiffChoices) {
    this.policy = new TolerancePolicy(choices.tolerance ?? null)
  }

  public diffOfPair(left: Sheet, right: Sheet): SheetDiff {
    const { columns, headerRows } = headerPairing(left.rows, right.rows)
    const state = sheetStateOf(left, right)
    const pair = { left, right, columns, leftMeta: state.leftMeta, rightMeta: state.rightMeta }
    const aligned = alignSheetRows(pair, this.choices, this.policy)
    // Where each paired column sits in the display order.
    const displayAt = columns.flatMap((column, index) =>
      column.left === null || column.right === null ? [] : [index]
    )
    const rows = aligned.rows.map((row) => rowEntryOf(row, { ...pair, displayAt }, this.policy))
    return {
      name: left.name,
      present: 'both',
      rows,
      columns,
      columnsAdded: columns.filter((column) => column.left === null).length,
      columnsRemoved: columns.filter((column) => column.right === null).length,
      headerRows,
      duplicateKeys: aligned.duplicateKeys,
      ...totalsOf(rows),
      ...state
    }
  }
}
