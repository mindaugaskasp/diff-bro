import { type ComputedRef, type Ref, computed } from 'vue'
import { isInlineEditable } from '../Domain/isInlineEditable'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { SnippetSeed } from './SnippetSeed'

// The selected row reopened in the sheet: what makes the launcher an
// editor and not only a reader.
export function useEditCurrent(
  ...[load, current, open]: [
    (id: string) => Promise<string | null>,
    Readonly<Ref<QuickLookRow | null>>,
    (seed: SnippetSeed) => void
  ]
): { canEdit: ComputedRef<boolean>; editCurrent: () => Promise<void> } {
  const canEdit = computed(() => isInlineEditable(current.value))
  return {
    canEdit,
    // The whole body is loaded: saving the preview back would cut it.
    editCurrent: async (): Promise<void> => {
      const row = current.value
      if (!row || !canEdit.value) return
      const text = await load(row.id)
      if (text === null) return
      open({
        id: row.id,
        name: row.name ?? '',
        tags: row.tags ?? [],
        content: text,
        language: row.language
      })
    }
  }
}
