import { alignSheetRows } from '../Alignment/alignSheetRows'
import { headerPairing } from '../Alignment/headerPairing'
import { rowEntryOf } from './rowEntryOf'
import type { Sheet } from '../Sheet/Sheet'
import type { SheetDiff } from './SheetDiff'
import { sheetStateOf } from './sheetStateOf'
import { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import { totalsOf } from './totalsOf'
import type { DiffChoices } from './DiffChoices'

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
    const pairs = columns.flatMap((column, display) =>
      column.left === null || column.right === null
        ? []
        : [{ display, left: column.left, right: column.right }]
    )
    const context = { leftMeta: state.leftMeta, rightMeta: state.rightMeta, pairs }
    const rows = aligned.rows.map((row) => rowEntryOf(row, context, this.policy))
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
