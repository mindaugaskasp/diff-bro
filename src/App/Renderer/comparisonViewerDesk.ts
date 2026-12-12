import type { ViewerDesk } from '../../Modules/Comparison/renderer'
import { useCaptureRegion } from '../../renderer/src/composables/useCaptureRegion.js'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import { diagramDesk } from './diagramDesk'
import { diffWorkbench } from './diffWorkbench'
import { useDiffStore } from './useDiffStore'

// A zoom level of the legacy interface store.
const zoomOf = (held: unknown): number => (typeof held === 'number' ? held : 1)

// What the comparison's viewers reach: the comparison itself, the zoom it
// is drawn at, the picture taken of it, the stream channels, the drawing of a diagram
// and the diff editor.
export const comparisonViewerDesk: ViewerDesk = {
  comparison: () => useDiffStore(),
  zoom: () => zoomOf(useUiStore().diffZoom),
  captureRegion: (box): void => {
    useCaptureRegion(box)
  },
  get streams() {
    return window.api
  },
  diagrams: diagramDesk,
  diffWorkbench
}
