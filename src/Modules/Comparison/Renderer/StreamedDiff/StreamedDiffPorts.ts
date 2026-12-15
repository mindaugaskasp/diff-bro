import type { StreamClient } from '../../Contract/StreamClient'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

// What the streamed view reaches outside itself.
export interface StreamedDiffPorts {
  // The comparison whose two files are streamed.
  readonly comparison: () => Pick<ComparisonStore, 'left' | 'right' | 'showStats' | 'markDrawn'>
  // The zoom every comparison is drawn at.
  readonly zoom: () => number
  readonly streams: StreamClient
}
