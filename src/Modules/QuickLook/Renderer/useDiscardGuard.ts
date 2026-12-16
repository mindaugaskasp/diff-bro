import { type Ref, ref, watch } from 'vue'

interface Draft {
  readonly isDirty: { readonly ['value']: boolean }
  readonly isComposing: Ref<boolean>
  readonly name: Ref<string>
  readonly body: Ref<string>
  readonly language: Ref<string>
  readonly cancel: () => void
}

export interface DiscardGuard {
  readonly isAsking: Ref<boolean>
  back: () => void
  discard: () => void
}

// Backing out of unsaved work asks first; writing on answers it.
export function useDiscardGuard(draft: Draft): DiscardGuard {
  const isAsking = ref(false)
  watch([draft.name, draft.body, draft.language, draft.isComposing], () => {
    isAsking.value = false
  })
  const discard = (): void => {
    isAsking.value = false
    draft.cancel()
  }
  return {
    isAsking,
    back: (): void => {
      if (draft.isDirty.value) isAsking.value = true
      else discard()
    },
    discard
  }
}
