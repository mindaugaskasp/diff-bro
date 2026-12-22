import type { CellMetaFactory } from './CellMetaFactory'
import { cellValueOf } from './cellValueOf'
import { columnIndexOf } from '../Formula/columnIndexOf'
import { FORMULA_CAP } from './formulaCap'
import { isXmlTrue } from './isXmlTrue'
import type { PendingCell } from './PendingCell'
import { XlsxError } from './XlsxError'
import type { XmlSink } from './XmlSink'
import type { ReaderLimits } from './ReaderLimits'
import type { CellMetaEntry } from '../Sheet/CellMetaEntry'
import type { CellValue } from '../Sheet/CellValue'
import type { SheetGrid } from '../Sheet/SheetGrid'
import type { XmlElement } from './XmlElement'
import type { XmlText } from './XmlText'

type OpenRow = (CellValue | undefined)[]

function cellOf(element: XmlElement): PendingCell {
  return {
    type: element.attribute('t') ?? '',
    column: columnIndexOf(element.attribute('r') ?? ''),
    style: Number.parseInt(element.attribute('s') ?? '', 10),
    raw: '',
    inlineText: '',
    formula: '',
    sharedGroup: null,
    isMaster: false
  }
}

// Empty once the formula has reached its cap.
function formulaChunk(formula: string, chunk: XmlText): string {
  return formula.length < FORMULA_CAP ? chunk.decode() : ''
}

function denseRow(row: OpenRow): CellValue[] {
  return Array.from(row, (cell) => cell ?? null)
}

export class SheetParser implements XmlSink {
  private readonly rows: CellValue[][] = []
  private readonly cells: CellMetaEntry[] = []
  private readonly hiddenRows: number[] = []
  private row: OpenRow = []
  private isInRow = false
  private rowNumber = 1
  private cell: PendingCell | null = null
  private cellCount = 0
  private reading: 'value' | 'formula' | 'inline' | null = null

  public constructor(
    private readonly limits: ReaderLimits,
    private readonly sharedStrings: readonly string[],
    private readonly metaFactory: CellMetaFactory
  ) {}

  public open(element: XmlElement): void {
    if (element.name === 'c') this.cell = cellOf(element)
    else if (element.name === 'row') this.openRow(element)
    else this.openInside(element)
  }

  public text(chunk: XmlText): void {
    const cell = this.cell
    if (!cell) return
    if (this.reading === 'value') cell.raw += chunk.raw
    else if (this.reading === 'inline') cell.inlineText += chunk.decode()
    else if (this.reading === 'formula') cell.formula += formulaChunk(cell.formula, chunk)
  }

  public close(name: string): void {
    if (name === 'c') this.commitCell()
    else if (name === 'row') this.commitRow()
    else if (name === 'v' || name === 'f' || name === 't') this.reading = null
  }

  public hasEnough(): boolean {
    return this.cellCount > this.limits.maxCells
  }

  public grid(): SheetGrid {
    if (this.hasEnough()) throw new XlsxError('bomb', 'sheet exceeds the maximum cell count')
    return { rows: this.rows, cells: this.cells, hiddenRows: this.hiddenRows }
  }

  private openRow(element: XmlElement): void {
    const declared = Number.parseInt(element.attribute('r') ?? '', 10)
    this.row = []
    this.isInRow = true
    this.rowNumber = Number.isInteger(declared) && declared > 0 ? declared : this.rows.length + 1
    if (isXmlTrue(element.attribute('hidden'))) this.hiddenRows.push(this.rows.length)
  }

  private openInside(element: XmlElement): void {
    if (element.name === 'v') this.reading = 'value'
    else if (element.name === 'f') this.openFormula(element)
    else if (element.name === 't' && this.cell?.type === 'inlineStr') this.reading = 'inline'
  }

  private openFormula(element: XmlElement): void {
    this.reading = 'formula'
    if (!this.cell) return
    const isShared = element.attribute('t') === 'shared'
    this.cell.sharedGroup = isShared ? (element.attribute('si') ?? '') : null
    this.cell.isMaster = Boolean(element.attribute('ref'))
  }

  private commitCell(): void {
    const cell = this.cell
    this.cell = null
    if (!cell || !this.isInRow || cell.column < 0) return
    this.cellCount += 1
    if (!this.hasEnough()) this.place(cell)
  }

  private place(cell: PendingCell): void {
    const shown = cellValueOf(cell, this.sharedStrings)
    this.row[cell.column] = shown
    const meta = this.metaFactory.metaFor(cell, shown, this.rowNumber - 1)
    if (meta && this.cells.length < this.limits.maxMetaCells) {
      this.cells.push([this.rows.length, cell.column, meta])
    }
  }

  private commitRow(): void {
    this.rows.push(denseRow(this.row))
    this.row = []
    this.isInRow = false
  }
}
