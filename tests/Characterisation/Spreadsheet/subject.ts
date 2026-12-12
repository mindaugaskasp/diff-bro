// The one file that knows where the Spreadsheet module's code lives. The suites
// beside it were frozen through the conversion; only these bindings moved.
import {
  changeRegister as legacyRegister,
  toCsv as legacyCsv
} from '../../../src/renderer/src/utils/changeRegister.js'
import { DelimitedParser } from '../../../src/Modules/Spreadsheet/Domain/DelimitedParser'
import { sniffDelimiter as moduleSniffDelimiter } from '../../../src/Modules/Spreadsheet/Domain/sniffDelimiter'
import { parseXlsx } from '../../../src/Modules/Spreadsheet/index'
import {
  alignRows as moduleAlignRows,
  cellText,
  columnName as moduleColumnName,
  delimitedComparable,
  delimitedKind as moduleDelimitedKind,
  diffWorkbooks as moduleDiffWorkbooks,
  isDelimitedFile,
  isSameWorkbook as moduleIsSameWorkbook,
  isWorkbookFile,
  metaAt,
  workbookComparable
} from '../../../src/Modules/Spreadsheet/renderer'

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

// The suites feed the surface loosely typed and malformed input on purpose;
// this is the shape they hold it to, and where that input is cast in.
interface Surface {
  readonly parseXlsx: (
    bytes: Uint8Array,
    limits: ReaderLimits
  ) => { readonly sheets: readonly WireSheet[] }
  readonly sniffDelimiter: (text: string) => string
  readonly delimitedKind: (left: LoadedSide | null, right: LoadedSide | null) => string | null
  readonly isDelimitedFile: (file: LoadedSide | null, delimiter: string | null) => boolean
  readonly delimitedComparable: (file: LoadedSide, delimiter: string) => Comparable
  readonly isWorkbookFile: (file: LoadedSide | null) => boolean
  readonly workbookComparable: (file: LoadedSide) => Comparable
  readonly isSameWorkbook: (a: LoadedSide | null, b: LoadedSide | null) => boolean
  readonly diffWorkbooks: (
    left: readonly LooseSheet[] | undefined,
    right: readonly LooseSheet[] | undefined,
    choices: DiffChoices
  ) => SheetOutcome[]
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

const surface = {
  parseXlsx,
  sniffDelimiter: moduleSniffDelimiter,
  delimitedKind: moduleDelimitedKind,
  isDelimitedFile,
  delimitedComparable,
  isWorkbookFile,
  workbookComparable,
  isSameWorkbook: moduleIsSameWorkbook,
  diffWorkbooks: moduleDiffWorkbooks,
  alignRows: moduleAlignRows,
  columnName: moduleColumnName,
  cellText,
  metaAt
} as unknown as Surface

function refusalOf(fault: unknown): ReadOutcome {
  if (!(fault instanceof Error)) throw fault
  const code: unknown = Reflect.get(fault, 'code')
  return { ok: false, code: typeof code === 'string' ? code : '', message: fault.message }
}

export function workbookFrom(bytes: Uint8Array, limits: ReaderLimits = {}): ReadOutcome {
  try {
    return { ok: true, sheets: surface.parseXlsx(bytes, limits).sheets }
  } catch (fault) {
    return refusalOf(fault)
  }
}

export function parseDelimited(
  text: string,
  choices: { readonly delimiter?: string; readonly maxRows?: number } = {}
): DelimitedOutcome {
  return new DelimitedParser(choices.delimiter ?? ',', choices.maxRows).parse(text)
}

export function sniffDelimiter(text: string): string {
  return surface.sniffDelimiter(text)
}

export function delimitedKind(left: LoadedSide | null, right: LoadedSide | null): string | null {
  return surface.delimitedKind(left, right)
}

export function isCsvSide(file: LoadedSide | null, delimiter: string | null): boolean {
  return surface.isDelimitedFile(file, delimiter)
}

export function csvComparable(file: LoadedSide, delimiter: string): Comparable {
  return surface.delimitedComparable(file, delimiter)
}

export function isXlsxSide(file: LoadedSide | null): boolean {
  return surface.isWorkbookFile(file)
}

export function xlsxComparable(file: LoadedSide): Comparable {
  return surface.workbookComparable(file)
}

export function isSameWorkbook(a: LoadedSide | null, b: LoadedSide | null): boolean {
  return surface.isSameWorkbook(a, b)
}

export function diffWorkbooks(
  left?: readonly LooseSheet[],
  right?: readonly LooseSheet[],
  choices: DiffChoices = {}
): SheetOutcome[] {
  return surface.diffWorkbooks(left, right, choices)
}

export function alignRows(
  left: readonly Row[],
  right: readonly Row[],
  choices: DiffChoices = {}
): RowEntry[] {
  return surface.alignRows(left, right, choices)
}

export function columnName(index: number): string {
  return surface.columnName(index)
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
  return surface.cellText(
    cells?.[spot.column],
    surface.metaAt(meta, index, spot.column),
    spot.showing === 'formulas'
  )
}

// The changes of a workbook diff as a table a reviewer takes away: a
// header, then one row a change.
export function changeRegister(sheets?: readonly SheetOutcome[]): string[][] {
  const build = legacyRegister as (sheets?: readonly SheetOutcome[]) => string[][]
  return sheets === undefined ? build() : build(sheets)
}

// Rows as CSV text.
export const registerCsv = (rows: readonly (readonly unknown[])[]): string =>
  (legacyCsv as (rows: readonly (readonly unknown[])[]) => string)(rows)
