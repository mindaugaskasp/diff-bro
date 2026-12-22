import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { QuickLookRow } from '../Domain/QuickLookRow'
import { draftSaver } from './draftSaver'
import type { SnippetSeed } from './SnippetSeed'
import { useDraftFields } from './useDraftFields'
import { useDraftLanguage } from './useDraftLanguage'
import { useEditCurrent } from './useEditCurrent'
import type { ComposeLanguages } from './ComposeLanguages'
import type { ComposeLibrary } from './ComposeLibrary'

interface ComposeWiring {
  readonly library: ComposeLibrary
  readonly languages: ComposeLanguages
  readonly current: Readonly<Ref<QuickLookRow | null>>
  readonly onSaved?: (name: string) => void
}

export interface ComposeSheet {
  readonly isComposing: Ref<boolean>
  readonly isEditing: ComputedRef<boolean>
  readonly editingId: Ref<string | null>
  // Work a summons again must not throw away.
  readonly isDirty: ComputedRef<boolean>
  readonly name: Ref<string>
  readonly body: Ref<string>
  readonly language: Ref<string>
  readonly resolvedLanguage: ComputedRef<string>
  readonly isSaving: Ref<boolean>
  readonly canSave: ComputedRef<boolean>
  readonly canEdit: ComputedRef<boolean>
  open: (seed?: SnippetSeed) => void
  cancel: () => void
  save: () => Promise<string | null>
  editCurrent: () => Promise<void>
}

const fieldsOf = (
  fields: ReturnType<typeof useDraftFields>,
  draftLanguage: ReturnType<typeof useDraftLanguage>
): Pick<ComposeSheet, 'name' | 'body' | 'language' | 'resolvedLanguage'> => ({
  name: fields.name,
  body: fields.body,
  language: draftLanguage.language,
  resolvedLanguage: draftLanguage.resolved
})

// Writing a snippet from the launcher, without raising the app.
export function useComposeSheet(wiring: ComposeWiring): ComposeSheet {
  const isComposing = ref(false)
  const isSaving = ref(false)
  const fields = useDraftFields()
  const draftLanguage = useDraftLanguage(fields.body, wiring.languages)
  const canSave = computed(() => fields.hasBody.value && !isSaving.value)
  const open = (seed: SnippetSeed = {}): void => {
    fields.fill(seed)
    draftLanguage.reset(seed.language)
    isSaving.value = false
    isComposing.value = true
  }
  const save = draftSaver({ wiring, fields, draftLanguage, isSaving, isComposing, canSave })
  return {
    ...useEditCurrent(wiring.library.load, wiring.current, open),
    isComposing,
    isEditing: fields.isEditing,
    editingId: fields.editingId,
    isDirty: computed(() => isComposing.value && fields.isTouched.value),
    ...fieldsOf(fields, draftLanguage),
    isSaving,
    canSave,
    open,
    save,
    cancel: (): void => {
      draftLanguage.stop()
      isComposing.value = false
    }
  }
}
