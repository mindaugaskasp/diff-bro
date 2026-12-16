import type { ViewerDesk } from '../../../Modules/Comparison/renderer'
import { useCaptureRegion } from '../../../Modules/ImageExport/renderer'
import { useUiStore } from '../Window/useUiStore'
import { diagramDesk } from './diagramDesk'
import { diffWorkbench } from './diffWorkbench'
import { useDiffStore } from './useDiffStore'

// What the comparison's viewers reach: the comparison itself, the zoom it
// is drawn at, the picture taken of it, the stream channels, the drawing of a diagram
// and the diff editor.
export const comparisonViewerDesk: ViewerDesk = {
  comparison: () => useDiffStore(),
  zoom: () => useUiStore().diffZoom,
  captureRegion: (box): void => {
    useCaptureRegion(box)
  },
  get streams() {
    return window.api
  },
  diagrams: diagramDesk,
  diffWorkbench
}
