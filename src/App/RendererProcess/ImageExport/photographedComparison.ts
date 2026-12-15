import { type ComparisonStore, comparedSides } from '../../../Modules/Comparison/renderer'
import type { ImageExportPorts } from '../../../Modules/ImageExport/renderer'

type Photographed = ReturnType<ImageExportPorts['comparison']>

// A saved comparison as the vault hands it back: its fields, or none.
const savedFields = (payload: unknown): object =>
  typeof payload === 'object' && payload !== null ? payload : {}

// The comparison on screen, by what a picture asks of it.
export function photographedComparison(comparison: ComparisonStore): Photographed {
  return {
    isOnScreen: () =>
      comparison.mode !== 'paste' && comparison.left !== null && comparison.right !== null,
    sideNames: (): [string, string] => {
      const [left, right] = comparedSides(comparison)
      return [left.name, right.name]
    },
    revision: () => comparison.diffRevision,
    isStreamed: () => comparison.isStreamed(),
    showSaved: (payload) => {
      const live = comparison.snapshot()
      const isSavedLive = comparison.diffSaved
      comparison.restore(savedFields(payload))
      return (): void => {
        comparison.restore(live)
        if (!isSavedLive) comparison.markUnsaved()
      }
    }
  }
}
