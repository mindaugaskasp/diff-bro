// The one file that knows where the Spreadsheet module's code lives. The suites
// beside it are frozen through the conversion; only these bindings move.
import { readXlsx } from '../../../src/main/xlsx/index.js'
import { csvAdapter } from '../../../src/renderer/src/adapters/csvAdapter.js'
import { xlsxAdapter } from '../../../src/renderer/src/adapters/xlsxAdapter.js'
import { alignRows as legacyAlignRows } from '../../../src/renderer/src/utils/alignRows.js'
import {
  delimitedKind as legacyDelimitedKind,
  parseDelimited as legacyParseDelimited,
  sniffDelimiter as legacySniffDelimiter
} from '../../../src/renderer/src/utils/csv.js'
import { cellText, metaAt } from '../../../src/renderer/src/utils/sheetCells.js'
import {
  columnName as legacyColumnName,
  diffWorkbooks as legacyDiffWorkbooks
} from '../../../src/renderer/src/utils/spreadsheetDiff.js'

type Cell = string | number | boolean | null
export type Row = readonly Cell[]

// What main sends the renderer for one worksheet, and what a saved diff holds:
// name and rows, plus cells, hidden, hiddenRows and truncated where they apply.
export type WireSheet = Readonly<Record<string, unknown>> & {
  readonly name: string
  readonly rows: readonly Row[]
}

export type ReaderLimits = Readonly<
  Partial<
    Record<
      | 'maxInputBytes'
      | 'maxEntryBytes'
      | 'maxTotalBytes'
      | 'maxRatio'
      | 'maxCells'
      | 'maxMetaCells',
      number
    >
  >
>

export type ReadOutcome =
  | { readonly ok: true; readonly sheets: readonly WireSheet[] }
  | { readonly ok: false; readonly code: string; readonly message: string }

interface Tolerance {
  readonly abs?: number
  readonly pct?: number
}

export type LooseSheet = Readonly<Record<string, unknown>>

export interface DiffChoices {
  readonly tolerance?: Tolerance | null
  readonly keyColumns?:
    ReadonlyMap<string, readonly number[]> | Readonly<Record<string, readonly number[]>>
  readonly keyColumn?: number
  readonly maxProduct?: number
}

interface AlignedColumn {
  readonly left: number | null
  readonly right: number | null
  readonly name: string
}

export interface RowEntry {
  readonly status: 'same' | 'changed' | 'added' | 'removed'
  readonly left: Row | null
  readonly right: Row | null
  readonly leftIndex: number | null
  readonly rightIndex: number | null
  readonly changed: readonly number[]
  readonly formulaChanged?: readonly number[]
}

export interface SheetOutcome {
  readonly name: string
  readonly present: 'both' | 'left' | 'right'
  readonly rows: readonly RowEntry[]
  readonly stats: { readonly changed: number; readonly added: number; readonly removed: number }
  readonly columns: readonly AlignedColumn[]
  readonly columnsAdded: number
  readonly columnsRemoved: number
  readonly changes: number
  readonly headerRows: { readonly left: number; readonly right: number } | null
  readonly duplicateKeys: number
  readonly isHidden: boolean
  readonly hasFormulas: boolean
  readonly leftHidden: ReadonlySet<number>
  readonly rightHidden: ReadonlySet<number>
  readonly leftMeta: ReadonlyMap<number, unknown>
  readonly rightMeta: ReadonlyMap<number, unknown>
}

export type LoadedSide = Readonly<Record<string, unknown>>

export interface Comparable {
  readonly kind: string
  readonly sheets: readonly WireSheet[]
}

export interface DelimitedOutcome {
  readonly rows: readonly Row[]
  readonly isTruncated: boolean
}

export interface CellSpot {
  readonly row: number
  readonly column: number
  readonly showing?: 'values' | 'formulas'
}

type LegacySheetDiff = Omit<SheetOutcome, 'isHidden'> & Readonly<Record<'hidden', boolean>>

// The legacy JavaScript is untyped; this is the shape the suites hold it to.
interface LegacySurface {
  readonly readXlsx: (
    bytes: Uint8Array,
    limits: ReaderLimits
  ) => { readonly sheets: readonly WireSheet[] }
  readonly parseDelimited: (
    text: string,
    choices: object
  ) => Readonly<Record<'rows', readonly Row[]>> & Readonly<Record<'truncated', boolean>>
  readonly sniffDelimiter: (text: string) => string
  readonly delimitedKind: (left: LoadedSide | null, right: LoadedSide | null) => string | null
  readonly csvAdapter: {
    readonly matches: (file: LoadedSide | null, delimiter: string | null) => boolean
    readonly toComparable: (file: LoadedSide, delimiter: string) => Comparable
  }
  readonly xlsxAdapter: {
    readonly matches: (file: LoadedSide | null) => boolean
    readonly toComparable: (file: LoadedSide) => Comparable
    readonly sameContent: (a: LoadedSide | null, b: LoadedSide | null) => boolean
  }
  readonly diffWorkbooks: (
    left: readonly LooseSheet[] | undefined,
    right: readonly LooseSheet[] | undefined,
    choices: DiffChoices
  ) => LegacySheetDiff[]
  readonly alignRows: (
    left: readonly Row[],
    right: readonly Row[],
    choices: DiffChoices
  ) => RowEntry[]
  readonly columnName: (index: number) => string
  readonly cellText: (cell: unknown, meta: unknown, isShowingFormulas: boolean) => string
  readonly metaAt: (
    index: ReadonlyMap<number, unknown>,
    row: number | null | undefined,
    column: number
  ) => unknown
}

const legacy = {
  readXlsx,
  parseDelimited: legacyParseDelimited,
  sniffDelimiter: legacySniffDelimiter,
  delimitedKind: legacyDelimitedKind,
  csvAdapter,
  xlsxAdapter,
  diffWorkbooks: legacyDiffWorkbooks,
  alignRows: legacyAlignRows,
  columnName: legacyColumnName,
  cellText,
  metaAt
} as unknown as LegacySurface

function refusalOf(fault: unknown): ReadOutcome {
  if (!(fault instanceof Error)) throw fault
  const code: unknown = Reflect.get(fault, 'code')
  return { ok: false, code: typeof code === 'string' ? code : '', message: fault.message }
}

export function workbookFrom(bytes: Uint8Array, limits: ReaderLimits = {}): ReadOutcome {
  try {
    return { ok: true, sheets: legacy.readXlsx(bytes, limits).sheets }
  } catch (fault) {
    return refusalOf(fault)
  }
}

export function parseDelimited(
  text: string,
  choices: { readonly delimiter?: string; readonly maxRows?: number } = {}
): DelimitedOutcome {
  const parsed = legacy.parseDelimited(text, choices)
  return { rows: parsed.rows, isTruncated: parsed.truncated }
}

export function sniffDelimiter(text: string): string {
  return legacy.sniffDelimiter(text)
}

export function delimitedKind(left: LoadedSide | null, right: LoadedSide | null): string | null {
  return legacy.delimitedKind(left, right)
}

export function isCsvSide(file: LoadedSide | null, delimiter: string | null): boolean {
  return legacy.csvAdapter.matches(file, delimiter)
}

export function csvComparable(file: LoadedSide, delimiter: string): Comparable {
  return legacy.csvAdapter.toComparable(file, delimiter)
}

export function isXlsxSide(file: LoadedSide | null): boolean {
  return legacy.xlsxAdapter.matches(file)
}

export function xlsxComparable(file: LoadedSide): Comparable {
  return legacy.xlsxAdapter.toComparable(file)
}

export function isSameWorkbook(a: LoadedSide | null, b: LoadedSide | null): boolean {
  return legacy.xlsxAdapter.sameContent(a, b)
}

export function diffWorkbooks(
  left?: readonly LooseSheet[],
  right?: readonly LooseSheet[],
  choices: DiffChoices = {}
): SheetOutcome[] {
  return legacy.diffWorkbooks(left, right, choices).map(({ hidden: isHidden, ...sheet }) => ({
    ...sheet,
    isHidden
  }))
}

export function alignRows(
  left: readonly Row[],
  right: readonly Row[],
  choices: DiffChoices = {}
): RowEntry[] {
  return legacy.alignRows(left, right, choices)
}

export function columnName(index: number): string {
  return legacy.columnName(index)
}

function sideOf(
  sheet: SheetOutcome,
  entry: RowEntry,
  side: 'left' | 'right'
): { cells: Row | null; index: number | null; meta: ReadonlyMap<number, unknown> } {
  if (side === 'left') return { cells: entry.left, index: entry.leftIndex, meta: sheet.leftMeta }
  return { cells: entry.right, index: entry.rightIndex, meta: sheet.rightMeta }
}

// What the grid shows in one cell of one side of a sheet's diff.
export function shownText(sheet: SheetOutcome, side: 'left' | 'right', spot: CellSpot): string {
  const entry = sheet.rows[spot.row]
  if (!entry) throw new Error(`no row ${String(spot.row)} in sheet ${sheet.name}`)
  const { cells, index, meta } = sideOf(sheet, entry, side)
  return legacy.cellText(
    cells?.[spot.column],
    legacy.metaAt(meta, index, spot.column),
    spot.showing === 'formulas'
  )
}
