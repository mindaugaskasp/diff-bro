import type { SideName } from './ComparisonState'
import type { LoadedSide } from './LoadedSide'

export interface OutletActions {
  copyDiff: () => Promise<void>
  copyDiffAsFile: () => Promise<void>
  copySide: (side: SideName) => Promise<void>
  patchedSides: () => Promise<{ left: LoadedSide; right: LoadedSide } | null>
  exportDiff: () => Promise<void>
  // The changes of a grid as CSV text, and how many there are.
  exportChangeRegister: (register: {
    readonly count: number
    readonly text: string
  }) => Promise<void>
}
