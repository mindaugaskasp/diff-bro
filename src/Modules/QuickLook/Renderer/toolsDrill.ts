import type { ComputedRef, Ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'

interface Drilling {
  readonly current: ComputedRef<QuickLookRow | null>
  readonly selected: Ref<number>
  readonly isToolsOpen: Ref<boolean>
  readonly toggleTools: () => void
  readonly choose: (row: number) => void
}

// The right arrow drills into the tools, or into a tool; the left one
// shuts them again. Each says whether it did something.
export function toolsDrill(drilling: Drilling): {
  hasExpanded: () => boolean
  hasCollapsed: () => boolean
} {
  const { current, selected, isToolsOpen } = drilling
  return {
    hasExpanded: (): boolean => {
      const kind = current.value?.kind
      if (kind === 'tools') {
        isToolsOpen.value = true
        selected.value += 1
      }
      if (kind === 'command') drilling.choose(selected.value)
      return kind === 'tools' || kind === 'command'
    },
    hasCollapsed: (): boolean => {
      if (!isToolsOpen.value) return false
      drilling.toggleTools()
      return true
    }
  }
}
