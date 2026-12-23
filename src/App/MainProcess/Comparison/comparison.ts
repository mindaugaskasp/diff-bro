import { app } from 'electron'
import { startComparison } from '../../../Modules/Comparison/index'
import { COMPARISON_DESK } from './comparisonDesk'
import { workbookSheets } from '../Spreadsheet/workbookSheets'

// The files a comparison is made of. The rest of main reaches the read gate here.
export const COMPARISON = startComparison({
  profileFolder: () => app.getPath('userData'),
  workbookSheets,
  desk: COMPARISON_DESK
})
