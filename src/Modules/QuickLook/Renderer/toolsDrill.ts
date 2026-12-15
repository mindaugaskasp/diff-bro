import type { ComputedRef, Ref } from 'vue'
import type { Fold } from '../Domain/foldHeader'
import { foldAbove } from '../Domain/foldAbove'
import type { QuickLookRow } from '../Domain/QuickLookRow'

interface Drilling {
  readonly results: ComputedRef<QuickLookRow[]>
  readonly current: ComputedRef<QuickLookRow | null>
  readonly selected: Ref<number>
  readonly isToolsOpen: Ref<boolean>
  readonly isLibraryOpen: Ref<boolean>
  readonly toggleFold: (fold: Fold) => void
  readonly choose: (row: number) => void
}

const isFoldKind = (kind: string | undefined): kind is Fold =>
  kind === 'tools' || kind === 'library'

// Each says whether it did something, so the arrow is left to the caret otherwise.
export function toolsDrill(drilling: Drilling): {
  hasExpanded: () => boolean
  hasCollapsed: () => boolean
} {
  const { current, selected } = drilling
  const isOpen = (fold: Fold): boolean =>
    (fold === 'tools' ? drilling.isToolsOpen : drilling.isLibraryOpen).value
  return {
    hasExpanded: (): boolean => {
      const kind = current.value?.kind
      if (isFoldKind(kind) && !isOpen(kind)) {
        drilling.toggleFold(kind)
        selected.value += 1
      }
      if (kind === 'command') drilling.choose(selected.value)
      return isFoldKind(kind) || kind === 'command'
    },
    hasCollapsed: (): boolean => {
      const fold = foldAbove(drilling.results.value, selected.value)
      if (fold === null || !isOpen(fold)) return false
      drilling.toggleFold(fold)
      return true
    }
  }
}
