import { ref } from 'vue'
import type { SnippetStore } from '../Library/SnippetStore'
import { tentativeColor } from './tentativeColor'

const DIM = 'var(--text-dim)'

export interface TentativeColors {
  // The registry's colour for a known tag, else the one held here.
  readonly colorFor: (tag: string) => string
  readonly hold: (tag: string) => void
  // The held colours of some tags, only for those the registry lacks.
  readonly heldFor: (tags: readonly string[]) => Record<string, string>
}

// Colours for new tags are held here and written to the registry only on a
// save, so abandoning the editor leaves no stray.
export function useTentativeColors(store: SnippetStore): TentativeColors {
  const tentative = ref<Record<string, string>>({})
  const isUnknown = (tag: string): boolean => store.colorOf(tag) === null
  return {
    colorFor: (tag) => store.colorOf(tag) ?? tentative.value[tag] ?? DIM,
    hold: (tag): void => {
      if (!isUnknown(tag) || tentative.value[tag] !== undefined) return
      tentative.value = { ...tentative.value, [tag]: tentativeColor(store.tags, tentative.value) }
    },
    heldFor: (tags): Record<string, string> => {
      const held: Record<string, string> = {}
      for (const tag of tags) {
        const color = tentative.value[tag]
        if (isUnknown(tag) && color !== undefined) held[tag] = color
      }
      return held
    }
  }
}
