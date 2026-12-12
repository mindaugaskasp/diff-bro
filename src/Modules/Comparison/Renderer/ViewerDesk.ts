import type { Ref } from 'vue'
import type { StreamClient } from '../Contract/StreamClient'
import type { ComparisonStore } from './ComparisonStore'

// What a viewer of a comparison reaches outside itself.
export interface ViewerDesk {
  readonly comparison: () => ComparisonStore
  // The zoom every comparison is drawn at.
  readonly zoom: () => number
  // Offers the box a viewer scrolls in to whoever takes a picture of it.
  readonly captureRegion: (box: Ref<Element | null>) => void
  readonly streams: StreamClient
}
