import { cellText } from '../Sheet/cellText'
import { columnName } from '../Formula/columnName'
import { metaAt } from '../Sheet/metaAt'
import { REGISTER_HEADER } from './registerHeader'
import type { MetaIndex, SheetDiff } from '../SheetDiff/SheetDiff'
import type { AlignedColumn } from '../SheetDiff/AlignedColumn'
import type { RowEntry } from '../SheetDiff/RowEntry'

type Cells = RowEntry['left']

interface Side {
  readonly cells: Cells
  readonly meta: MetaIndex
  readonly index: number | null
}

const leftOf = (sheet: SheetDiff, entry: RowEntry): Side => ({
  cells: entry.left,
  meta: sheet.leftMeta,
  index: entry.leftIndex
})

const rightOf = (sheet: SheetDiff, entry: RowEntry): Side => ({
  cells: entry.right,
  meta: sheet.rightMeta,
  index: entry.rightIndex
})

const cellRef = (index: number | null, column: number | null): string =>
  index === null || column === null ? '' : `${columnName(column)}${(index + 1).toString()}`

function textAt(side: Side, column: number | null): string {
  if (column === null || side.cells === null || side.index === null) return ''
  return cellText(side.cells[column], metaAt(side.meta, side.index, column), false)
}

// One line for one changed cell: where it is, and what it held on each
// side.
function cellLine(
  ...[sheet, entry, change]: [SheetDiff, RowEntry, readonly [AlignedColumn, string]]
): string[] {
  const [column, kind] = change
  const [left, right] = [leftOf(sheet, entry), rightOf(sheet, entry)]
  const where = cellRef(left.index, column.left)
  return [
    sheet.name,
    where === '' ? cellRef(right.index, column.right) : where,
    column.name,
    kind,
    textAt(left, column.left),
    textAt(right, column.right)
  ]
}

function cellLines(sheet: SheetDiff, entry: RowEntry): string[][] {
  const columnsAt = (indexes: readonly number[]): AlignedColumn[] =>
    indexes.flatMap((index) => sheet.columns.slice(index, index + 1))
  const changes: (readonly [AlignedColumn, string])[] = [
    ...columnsAt(entry.changed).map((column) => [column, 'Value'] as const),
    ...columnsAt(entry.formulaChanged).map((column) => [column, 'Formula'] as const)
  ]
  return changes.map((change) => cellLine(sheet, entry, change))
}

// One line for a row that came or went, with its cells joined and the
// empty ones left out.
function rowLine(sheet: SheetDiff, entry: RowEntry): string[] {
  const isAdded = entry.status === 'added'
  const side = isAdded ? rightOf(sheet, entry) : leftOf(sheet, entry)
  const joined = sheet.columns
    .map((column) => textAt(side, isAdded ? column.right : column.left))
    .filter((text) => text !== '')
    .join(' | ')
  const row = (Number(side.index) + 1).toString()
  return isAdded
    ? [sheet.name, row, '', 'Row added', '', joined]
    : [sheet.name, row, '', 'Row removed', joined, '']
}

// One line for a column only one side has, and not one a row.
const columnLines = (sheet: SheetDiff): string[][] =>
  sheet.columns
    .filter((column) => column.left === null || column.right === null)
    .map((column) => {
      const kind = column.left === null ? 'Column added' : 'Column removed'
      return [sheet.name, '', column.name, kind, '', '']
    })

function rowLines(sheet: SheetDiff, entry: RowEntry): string[][] {
  if (entry.status === 'changed') return cellLines(sheet, entry)
  return entry.status === 'same' ? [] : [rowLine(sheet, entry)]
}

// A workbook diff as a table a reviewer takes away: the header, then one
// line a change, with the cell it happened in.
export function changeRegister(sheets: readonly SheetDiff[] = []): string[][] {
  const lines = sheets.flatMap((sheet) => [
    ...columnLines(sheet),
    ...sheet.rows.flatMap((entry) => rowLines(sheet, entry))
  ])
  return [[...REGISTER_HEADER], ...lines]
}
