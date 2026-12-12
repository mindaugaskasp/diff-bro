import type { FileDesk } from '../Application/Ports/FileDesk'

// What the module is lent: the dialogs, the clipboard and the settings, the
// profile folder, and the Spreadsheet module's reader.
export interface ComparisonPorts {
  readonly desk: FileDesk
  readonly profileFolder: () => string
  readonly workbookSheets: (bytes: Uint8Array, maxInputBytes: number) => unknown[]
}
