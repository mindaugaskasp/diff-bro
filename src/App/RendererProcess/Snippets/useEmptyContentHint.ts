import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { useUiStore } from '../Window/useUiStore'

interface HintWiring {
  readonly content: Readonly<Ref<string>>
  readonly editMode: Readonly<Ref<boolean>>
  readonly isInFront: () => boolean
}

const isBlank = (text: string): boolean => text.trim() === ''

// Whether to say a snippet needs content: only once a save was tried on the
// empty body, or what was typed was taken out again.
export function useEmptyContentHint({
  content,
  editMode,
  isInFront
}: HintWiring): ComputedRef<boolean> {
  const isAsked = ref(false)
  watch(
    () => useUiStore().snippetSaveRequest,
    () => {
      if (isInFront()) isAsked.value = true
    }
  )
  watch(content, (now, before) => {
    if (isBlank(now) && !isBlank(before)) isAsked.value = true
  })
  return computed(() => editMode.value && isBlank(content.value) && isAsked.value)
}
