import type { Ref } from 'vue'
import type { StreamClient } from '../../Contract/StreamClient'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'
import type { DiagramDesk } from '../Diagram/DiagramDesk'
import type { DiffWorkbench } from './DiffWorkbench'

// What a viewer of a comparison reaches outside itself.
export interface ViewerDesk {
  readonly comparison: () => ComparisonStore
  // The zoom every comparison is drawn at.
  readonly zoom: () => number
  // Offers the box a viewer scrolls in to whoever takes a picture of it.
  readonly captureRegion: (box: Ref<Element | null>) => void
  readonly streams: StreamClient
  readonly diagrams: DiagramDesk
  // Asked for in a viewer's setup: the editor follows the app's settings.
  readonly diffWorkbench: () => DiffWorkbench
}
