import type { FileDesk } from '../Application/Ports/FileDesk'
import type { Readers } from '../Application/Ports/Readers'

// What the module is lent: the dialogs, the clipboard and the settings, the
// profile folder, and the Spreadsheet module's reader.
export interface ComparisonPorts {
  readonly desk: FileDesk
  readonly profileFolder: () => string
  readonly workbookSheets: Readers['workbookSheets']
}
