import { type Ref, ref } from 'vue'

// A dirty draft confirms before it closes.
export function useDraftClose(
  isDirty: Readonly<Ref<boolean>>,
  close: () => void
): {
  close: () => void
  confirmingDiscard: Ref<boolean>
  requestClose: () => void
  keepEditing: () => void
  discardDraft: () => void
} {
  const confirmingDiscard = ref(false)
  return {
    close,
    confirmingDiscard,
    requestClose: (): void => {
      if (isDirty.value) confirmingDiscard.value = true
      else close()
    },
    keepEditing: (): void => {
      confirmingDiscard.value = false
    },
    discardDraft: (): void => {
      confirmingDiscard.value = false
      close()
    }
  }
}
