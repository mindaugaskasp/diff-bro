import type { SpreadsheetFile } from './SpreadsheetFile'

export function isDelimitedFile(
  file: SpreadsheetFile | null | undefined,
  delimiter: string | null | undefined
): boolean {
  return Boolean(delimiter) && typeof file?.content === 'string'
}
