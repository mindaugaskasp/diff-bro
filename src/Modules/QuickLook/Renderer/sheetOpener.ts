import type { ComputedRef } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import type { useComposeSheet } from './useComposeSheet'

interface Opening {
  readonly results: ComputedRef<QuickLookRow[]>
  readonly compose: ReturnType<typeof useComposeSheet>
  readonly openInMain: (row: QuickLookRow) => void
}

// The sheet's own way into the main window: a draft or an edit is kept
// first, and the snippet is sent as it was kept.
export function sheetOpener(opening: Opening): { openFromSheet: () => Promise<void> } {
  const { compose, openInMain } = opening
  return {
    openFromSheet: async (): Promise<void> => {
      const isUnkept = compose.isDirty.value || !compose.isEditing.value
      const id = isUnkept ? await compose.save() : compose.editingId.value
      if (id !== null) openInMain({ kind: 'snippet', id })
    }
  }
}
