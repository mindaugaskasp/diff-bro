import type { ComputedRef, Ref } from 'vue'
import { saveDraft } from './saveDraft'
import type { useDraftFields } from './useDraftFields'
import type { useDraftLanguage } from './useDraftLanguage'
import type { ComposeLibrary } from './ComposeLibrary'

interface Saving {
  readonly wiring: { readonly library: ComposeLibrary; readonly onSaved?: (name: string) => void }
  readonly fields: ReturnType<typeof useDraftFields>
  readonly draftLanguage: ReturnType<typeof useDraftLanguage>
  readonly isSaving: Ref<boolean>
  readonly isComposing: Ref<boolean>
  readonly canSave: ComputedRef<boolean>
}

// The save of the sheet: the id the draft was kept under, or null where
// it could not be, the sheet then staying over it.
export function draftSaver(saving: Saving): () => Promise<string | null> {
  const { wiring, fields, draftLanguage, isSaving, isComposing, canSave } = saving
  return async () => {
    if (!canSave.value) return null
    isSaving.value = true
    const id = await saveDraft(wiring.library, fields.editingId.value, {
      name: fields.name.value,
      content: fields.body.value,
      language: draftLanguage.language.value,
      tags: fields.editingTags.value,
      isContentChanged: fields.isContentChanged.value
    })
    isSaving.value = false
    if (id === null) return null
    isComposing.value = false
    wiring.onSaved?.(fields.name.value)
    return id
  }
}
