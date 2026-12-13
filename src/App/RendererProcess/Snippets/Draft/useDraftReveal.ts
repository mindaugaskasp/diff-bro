import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { isSecret } from '../../../../Modules/Snippets/renderer'
import type { SnippetEditing } from './SnippetEditing'
import { useSnippetStore } from '../useSnippetStore'

// A new snippet is being typed, so it shows; a secret opens masked and
// shows only when its owner asks. That is per opening, never kept.
export function useDraftReveal(
  editing: SnippetEditing,
  isNew: Readonly<Ref<boolean>>
): {
  secret: ComputedRef<boolean>
  revealed: Ref<boolean>
  masked: ComputedRef<boolean>
  toggleReveal: () => void
} {
  const store = useSnippetStore()
  // Set from the row's menu, so read from the library, never edited here.
  const secret = computed(
    () => editing.id !== null && isSecret(store.entries.find((entry) => entry.id === editing.id))
  )
  const revealed = ref(isNew.value)
  return {
    secret,
    revealed,
    masked: computed(() => secret.value && !revealed.value),
    toggleReveal: (): void => {
      revealed.value = !revealed.value
    }
  }
}
