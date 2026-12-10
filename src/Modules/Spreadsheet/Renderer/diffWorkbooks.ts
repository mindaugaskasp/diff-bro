import { sheetOf } from '../Contract/sheetOf'
import type { WireSheet } from '../Contract/WireSheetSchema'
import { diffSheets } from '../Domain/diffSheets'
import type { DiffChoices, SheetDiff, Tolerance } from '../Domain/SheetDiff'

type KeyColumns = ReadonlyMap<string, readonly number[]>

// What the legacy viewer passes. Its key columns count only when they are a Map:
// a sheet name comes from the file, and must not resolve on a plain object.
export interface WorkbookDiffRequest {
  readonly tolerance?: Tolerance | null | undefined
  readonly keyColumns?: KeyColumns | Readonly<Record<string, unknown>> | null | undefined
  readonly keyColumn?: number | undefined
  readonly maxProduct?: number | undefined
}

function choicesOf(request: WorkbookDiffRequest): DiffChoices {
  const { keyColumns, ...rest } = request
  return keyColumns instanceof Map ? { ...rest, keyColumns } : rest
}

export function diffWorkbooks(
  left: readonly WireSheet[] = [],
  right: readonly WireSheet[] = [],
  request: WorkbookDiffRequest = {}
): SheetDiff[] {
  return diffSheets(left.map(sheetOf), right.map(sheetOf), choicesOf(request))
}
