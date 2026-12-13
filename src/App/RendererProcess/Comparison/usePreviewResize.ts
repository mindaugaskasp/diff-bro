import {
  type PreviewResize,
  usePreviewResize as resizeOf
} from '../../../Modules/Comparison/renderer'
import { persistence } from '../Persistence/persistence'

// The height of a snippet's diagram preview, kept with the app's own
// persistence.
export const usePreviewResize = (space: () => number): PreviewResize => resizeOf(space, persistence)
