import { app } from 'electron'
import { startComparison } from '../../../Modules/Comparison/index'
import { parseXlsx } from '../../../Modules/Spreadsheet/index'
import { COMPARISON_DESK } from './comparisonDesk'

// The files a comparison is made of. The rest of main reaches the read gate here.
export const COMPARISON = startComparison({
  profileFolder: () => app.getPath('userData'),
  workbookSheets: (bytes, maxInputBytes) => parseXlsx(bytes, { maxInputBytes }).sheets,
  desk: COMPARISON_DESK
})
