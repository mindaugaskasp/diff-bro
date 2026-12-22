import { alignSides } from './alignSides'
import { compositeKey } from './compositeKey'
import { type KeyedRows, matchRowsByKey } from './matchRowsByKey'
import { pairedColumns } from './pairedColumns'
import { rowKey } from './rowKey'
import type { RowSides } from './RowSides'
import type { SideRow } from './SideRow'
import type { MetaIndex, PairedColumn } from '../SheetDiff/SheetDiff'
import type { SheetPair } from '../SheetDiff/SheetPair'
import { comparableRow } from '../Tolerance/comparableRow'
import type { TolerancePolicy } from '../Tolerance/TolerancePolicy'
import type { CellValue } from '../Sheet/CellValue'
import type { SheetRow } from '../Sheet/SheetRow'
import type { DiffChoices } from '../SheetDiff/DiffChoices'

type KeyOf = (row: SheetRow) => string

interface SideSource {
  readonly rows: readonly SheetRow[]
  readonly meta: MetaIndex
  // The sheet's column under each paired column, in order.
  readonly projection: readonly number[]
}

// Keys are read from the raw row: a key cell whose formula was replaced still names its row.
function sideRowsOf(source: SideSource, keyOf: KeyOf): SideRow<CellValue>[] {
  return source.rows.map((row, index) => {
    const tagged = comparableRow(row, index, source.meta)
    const compared = source.projection.map((column) => tagged[column] ?? null)
    return { index, compared, shown: row, key: keyOf(row) }
  })
}

function sidesOf(
  pair: SheetPair,
  pairs: readonly PairedColumn[],
  keyOf: { readonly left: KeyOf; readonly right: KeyOf }
): RowSides<CellValue> {
  const left = {
    rows: pair.left.rows,
    meta: pair.leftMeta,
    projection: pairs.map((column) => column.left)
  }
  const right = {
    rows: pair.right.rows,
    meta: pair.rightMeta,
    projection: pairs.map((column) => column.right)
  }
  return { left: sideRowsOf(left, keyOf.left), right: sideRowsOf(right, keyOf.right) }
}

// A key column only one side has cannot key both, so it is dropped.
function keyColumnsOf(pair: SheetPair, choices: DiffChoices): PairedColumn[] {
  const chosen = choices.keyColumns?.get(pair.left.name) ?? []
  return pairedColumns(chosen.flatMap((index) => pair.columns[index] ?? []))
}

function contentRows(
  pair: SheetPair,
  pairs: readonly PairedColumn[],
  choices: DiffChoices
): KeyedRows<CellValue> {
  const keyColumn = pairs[choices.keyColumn ?? 0]
  const sides = sidesOf(pair, pairs, {
    left: (row) => rowKey(row, keyColumn?.left ?? 0),
    right: (row) => rowKey(row, keyColumn?.right ?? 0)
  })
  return { rows: alignSides(sides, choices), duplicateKeys: 0 }
}

export function alignSheetRows(
  pair: SheetPair,
  choices: DiffChoices,
  policy: TolerancePolicy
): KeyedRows<CellValue> {
  const pairs = pairedColumns(pair.columns)
  const keys = keyColumnsOf(pair, choices)
  if (keys.length === 0) return contentRows(pair, pairs, choices)
  const leftColumns = keys.map((column) => column.left)
  const rightColumns = keys.map((column) => column.right)
  const sides = sidesOf(pair, pairs, {
    left: (row) => compositeKey(row, leftColumns),
    right: (row) => compositeKey(row, rightColumns)
  })
  return matchRowsByKey(sides, policy)
}
