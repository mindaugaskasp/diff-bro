import type { GridViewerDesk } from '../../../Modules/Spreadsheet/renderer'
import { comparisonViewerDesk } from '../Comparison/comparisonViewerDesk'

// What the grid viewer reaches: the comparison's two grids, the zoom, the
// picture taken of it, and the comparison's own outlets.
export const gridViewerDesk: GridViewerDesk = {
  grids: () => comparisonViewerDesk.comparison().gridSheets(),
  zoom: comparisonViewerDesk.zoom,
  captureRegion: comparisonViewerDesk.captureRegion,
  stepRequest: () => comparisonViewerDesk.comparison().changeStep,
  clearLineStats: (): void => {
    comparisonViewerDesk.comparison().showStats(null)
  },
  exportRegister: async (register) =>
    comparisonViewerDesk.comparison().exportChangeRegister(register)
}
