import { sheetOf } from '../Contract/sheetOf'
import type { WireSheet } from '../Contract/WireSheetSchema'
import { diffSheets } from '../Domain/SheetDiff/diffSheets'
import type { SheetDiff } from '../Domain/SheetDiff/SheetDiff'
import type { DiffChoices } from '../Domain/SheetDiff/DiffChoices'
import type { Tolerance } from '../Domain/SheetDiff/Tolerance'

type KeyColumns = ReadonlyMap<string, readonly number[]>

// Key columns count only as a Map: a sheet name from the file must not resolve on a plain object.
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
