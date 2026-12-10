import type { SpreadsheetFile } from './SpreadsheetFile'

// A side compares as a grid only once a delimiter has been decided for it.
export function isDelimitedFile(
  file: SpreadsheetFile | null | undefined,
  delimiter: string | null | undefined
): boolean {
  return Boolean(delimiter) && typeof file?.content === 'string'
}
