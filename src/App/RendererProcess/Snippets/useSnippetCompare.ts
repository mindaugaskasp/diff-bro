import { type ComputedRef, type Ref, computed } from 'vue'
import { useDiffStore } from '../Comparison/useDiffStore'

interface Compared {
  readonly id: string | null
  readonly openedPath?: string | undefined
}

// A snippet document's Compare with: the saved snippet, else the file it was
// opened from, onto the left side. Never a secret.
export function useSnippetCompare(...[editing, isSecret]: [Compared, Readonly<Ref<boolean>>]): {
  canCompare: ComputedRef<boolean>
  compareWith: () => Promise<void>
} {
  return {
    canCompare: computed(
      () => (Boolean(editing.id) || Boolean(editing.openedPath)) && !isSecret.value
    ),
    compareWith: async (): Promise<void> => {
      const diff = useDiffStore()
      await (editing.id
        ? diff.dropSnippets([editing.id], 'left')
        : diff.drop('left', editing.openedPath ?? ''))
    }
  }
}
