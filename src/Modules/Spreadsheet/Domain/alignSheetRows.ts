import { alignRows } from './alignRows'
import { comparableRows } from './comparableRows'
import { compositeKeys } from './compositeKeys'
import { type KeyedRows, matchRowsByKey } from './matchRowsByKey'
import { pairedColumns } from './pairedColumns'
import { rowKeys } from './rowKeys'
import type { DiffChoices, PairedColumn } from './SheetDiff'
import type { SheetPair } from './SheetPair'
import type { ComparableRow } from './TaggedCell'
import type { TolerancePolicy } from './TolerancePolicy'

interface Projected {
  readonly pairs: readonly PairedColumn[]
  readonly leftRows: readonly ComparableRow[]
  readonly rightRows: readonly ComparableRow[]
}

// Rows re-indexed into the paired-column space.
function projectedRows(
  rows: readonly ComparableRow[],
  indices: readonly number[]
): ComparableRow[] {
  return rows.map((row) => indices.map((index) => row[index] ?? null))
}

// The columns a reader chose as the row's identity. One only one side has cannot
// key both, so it is dropped.
function keyColumnsOf(pair: SheetPair, choices: DiffChoices): PairedColumn[] {
  const chosen = choices.keyColumns?.get(pair.left.name) ?? []
  return pairedColumns(chosen.flatMap((index) => pair.columns[index] ?? []))
}

function contentRows(pair: SheetPair, sides: Projected, choices: DiffChoices): KeyedRows {
  const keyColumn = sides.pairs[choices.keyColumn ?? 0]
  const rows = alignRows(sides.leftRows, sides.rightRows, {
    tolerance: choices.tolerance,
    maxProduct: choices.maxProduct,
    leftKeys: rowKeys(pair.left.rows, keyColumn?.left ?? 0),
    rightKeys: rowKeys(pair.right.rows, keyColumn?.right ?? 0)
  })
  return { rows, duplicateKeys: 0 }
}

function projectedSides(pair: SheetPair): Projected {
  const pairs = pairedColumns(pair.columns)
  const leftAt = pairs.map((column) => column.left)
  const rightAt = pairs.map((column) => column.right)
  return {
    pairs,
    leftRows: projectedRows(comparableRows(pair.left, pair.leftMeta), leftAt),
    rightRows: projectedRows(comparableRows(pair.right, pair.rightMeta), rightAt)
  }
}

// Aligns a sheet pair's rows over the columns both sides have: by key where the
// reader named one, otherwise by whole-row contents. Pairing keys are read from
// the raw rows, because a key cell whose formula was replaced still names its row.
export function alignSheetRows(
  pair: SheetPair,
  choices: DiffChoices,
  policy: TolerancePolicy
): KeyedRows {
  const sides = projectedSides(pair)
  const keys = keyColumnsOf(pair, choices)
  if (keys.length === 0) return contentRows(pair, sides, choices)
  const leftKeys = compositeKeys(
    pair.left.rows,
    keys.map((column) => column.left)
  )
  const rightKeys = compositeKeys(
    pair.right.rows,
    keys.map((column) => column.right)
  )
  return matchRowsByKey({ ...sides, leftKeys, rightKeys }, policy)
}
