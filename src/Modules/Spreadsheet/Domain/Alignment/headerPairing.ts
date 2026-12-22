import type { EditStep } from './EditStep'
import { editSteps } from './editSteps'
import { pairedColumns } from './pairedColumns'
import type { Rows } from '../SheetDiff/SheetDiff'
import type { AlignedColumn } from '../SheetDiff/AlignedColumn'

export interface ColumnPairing {
  readonly columns: readonly AlignedColumn[]
  // Null when the pairing fell back to position.
  readonly headerRows: { readonly left: number; readonly right: number } | null
}

const MAX_COLUMNS = 4096
// Past a handful of rows, a "header" is just the first row that looks like one.
const MAX_HEADER_SCAN = 10

// The widest row, not the header: a sheet may carry cells past its own header.
function widthOf(rows: Rows): number {
  return Math.min(Math.max(0, ...rows.map((row) => row.length)), MAX_COLUMNS)
}

function labelsAt(rows: Rows, width: number, rowAt: number): string[] {
  const header = rows[rowAt] ?? []
  return Array.from({ length: width }, (_cell, column) => String(header[column] ?? ''))
}

// A blank or repeated label would pair columns by coincidence; a header needs a row beneath it.
function isUsableHeader(labels: readonly string[], rowsBeneath: number): boolean {
  if (labels.length === 0 || rowsBeneath < 1) return false
  return labels.every(Boolean) && new Set(labels).size === labels.length
}

function headerRowAt(rows: Rows, width: number): number | null {
  const limit = Math.min(rows.length, MAX_HEADER_SCAN)
  for (let rowAt = 0; rowAt < limit; rowAt++) {
    if (isUsableHeader(labelsAt(rows, width, rowAt), rows.length - rowAt - 1)) return rowAt
  }
  return null
}

function positionalColumns(left: readonly string[], right: readonly string[]): AlignedColumn[] {
  return Array.from({ length: Math.max(left.length, right.length) }, (_column, index) => ({
    left: index < left.length ? index : null,
    right: index < right.length ? index : null,
    name: [left[index], right[index]].find(Boolean) ?? ''
  }))
}

interface Label {
  readonly index: number
  readonly text: string
}

const labelsOf = (texts: readonly string[]): Label[] =>
  texts.map((text, index) => ({ index, text }))

function headerColumn(step: EditStep<Label>): AlignedColumn {
  if (step.left === null) return { left: null, right: step.right.index, name: step.right.text }
  return { left: step.left.index, right: step.right?.index ?? null, name: step.left.text }
}

function headerColumns(left: readonly string[], right: readonly string[]): AlignedColumn[] {
  return editSteps(labelsOf(left), labelsOf(right), (label) => label.text).map(headerColumn)
}

function sideOf(rows: Rows): { readonly headerAt: number | null; readonly labels: string[] } {
  const width = widthOf(rows)
  const headerAt = headerRowAt(rows, width)
  return { headerAt, labels: labelsAt(rows, width, headerAt ?? 0) }
}

export function headerPairing(leftRows: Rows, rightRows: Rows): ColumnPairing {
  const left = sideOf(leftRows)
  const right = sideOf(rightRows)
  const byPosition = { columns: positionalColumns(left.labels, right.labels), headerRows: null }
  if (left.headerAt === null || right.headerAt === null) return byPosition
  const columns = headerColumns(left.labels, right.labels)
  // Pairing a minority of the columns means the row was data, not headers.
  const narrower = Math.min(left.labels.length, right.labels.length)
  if (pairedColumns(columns).length * 2 <= narrower) return byPosition
  return { columns, headerRows: { left: left.headerAt, right: right.headerAt } }
}
