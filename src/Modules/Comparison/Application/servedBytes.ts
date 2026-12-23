import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { isBinaryHead } from '../Domain/FileRead/isBinaryHead'
import { isXlsxArchive } from '../Domain/FileRead/isXlsxArchive'
import type { ServedFile } from '../Domain/FileRead/ServedFile'
import { SPREADSHEET_CAP_BYTES } from '../Domain/FileRead/spreadsheetCapBytes'
import type { Readers } from './Ports/Readers'
import type { ReadRefusal } from '../Domain/FileRead/ReadRefusal'

interface Named {
  readonly path: string
  readonly name: string
  readonly size: number
}

const messageOf = (fault: unknown): string =>
  fault instanceof Error ? fault.message : 'unreadable spreadsheet'

// A bomb, a doctype, a bad archive or anything unexpected: not a loadable
// comparison, and a polite reason for it.
async function workbook(
  ...[file, bytes, readers]: [Named, Uint8Array, Readers]
): Promise<Result<ServedFile, ReadRefusal>> {
  try {
    const sheets = await readers.workbookSheets(bytes, SPREADSHEET_CAP_BYTES)
    return ok({ ...file, kind: 'spreadsheet', sheets })
  } catch (fault) {
    return err({ code: 'xlsx', name: file.name, path: file.path, message: messageOf(fault) })
  }
}

// A file's bytes as what a window is handed: a workbook's sheets, text in
// the encoding it looks to be, or a refusal for what is not text.
export async function servedBytes(
  ...[file, bytes, readers]: [Named, Uint8Array, Readers]
): Promise<Result<ServedFile, ReadRefusal>> {
  if (isXlsxArchive(file.name, bytes)) return workbook(file, bytes, readers)
  if (isBinaryHead(bytes)) return err({ code: 'binary', name: file.name, path: file.path })
  const { path, name, size } = file
  return ok({ path, name, ...readers.decodeText(bytes), size })
}
