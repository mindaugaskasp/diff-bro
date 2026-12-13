import { type Ref, onScopeDispose } from 'vue'
import { AUTOSAVE_MS } from './autosaveMs'

interface Autosaved {
  readonly isNew: Ref<boolean>
  readonly isDirty: Ref<boolean>
  readonly editMode: Ref<boolean>
  readonly canSave: Ref<boolean>
  readonly save: () => void
}

// The edits to a saved snippet are saved as they go. A new draft is never
// saved for its writer.
export function useSnippetAutosave(watched: Autosaved): void {
  const isDue = (): boolean =>
    !watched.isNew.value && watched.isDirty.value && watched.editMode.value && watched.canSave.value
  const timer = setInterval(() => {
    if (isDue()) watched.save()
  }, AUTOSAVE_MS)
  onScopeDispose(() => {
    clearInterval(timer)
  })
}
