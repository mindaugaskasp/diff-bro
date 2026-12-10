import type { CellDisplayFormatter } from './CellDisplayFormatter'
import { FORMULA_CAP } from './formulaCap'
import { isTemporalFormat } from './isTemporalFormat'
import type { PendingCell } from './PendingCell'
import type { CellMeta, CellValue } from './Sheet'
import { shiftFormula } from './shiftFormula'
import { toR1C1 } from './toR1C1'

interface MasterFormula {
  readonly text: string
  readonly row: number
  readonly column: number
}

function formulaMeta(text: string, row: number, column: number): CellMeta {
  if (!text) return {}
  return { formula: text, normalForm: toR1C1(text, row, column).slice(0, FORMULA_CAP) }
}

// Builds what one cell carries beyond its value, remembering each shared formula's
// master so its followers, which arrive empty, can be given theirs.
export class CellMetaFactory {
  private readonly masters = new Map<string, MasterFormula>()

  public constructor(
    private readonly formatCodes: readonly string[],
    private readonly formatter: CellDisplayFormatter
  ) {}

  // Null where the cell has nothing to add. `row` is the 0-based row it declares.
  public metaFor(cell: PendingCell, shown: CellValue, row: number): CellMeta | null {
    const meta: CellMeta = {
      ...formulaMeta(this.formulaOf(cell, row), row, cell.column),
      ...(cell.type === 'e' ? { isError: true } : {}),
      ...this.displayMeta(cell.style, shown)
    }
    return Object.keys(meta).length > 0 ? meta : null
  }

  private formulaOf(cell: PendingCell, row: number): string {
    if (cell.formula) return this.ownFormula(cell, row)
    const master = cell.sharedGroup === null ? undefined : this.masters.get(cell.sharedGroup)
    if (!master) return ''
    return shiftFormula(master.text, row - master.row, cell.column - master.column)
  }

  private ownFormula(cell: PendingCell, row: number): string {
    const text = cell.formula.slice(0, FORMULA_CAP)
    if (cell.sharedGroup !== null && cell.isMaster) {
      this.masters.set(cell.sharedGroup, { text, row, column: cell.column })
    }
    return text
  }

  private displayMeta(style: number, shown: CellValue): CellMeta {
    const code = Number.isInteger(style) ? this.formatCodes[style] : undefined
    const display = code ? this.formatter.displayText(shown, code) : null
    if (!code || display === null) return {}
    return isTemporalFormat(code) ? { display, isTemporal: true } : { display }
  }
}
