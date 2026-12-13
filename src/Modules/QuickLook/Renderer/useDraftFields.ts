import { type ComputedRef, type Ref, computed, ref } from 'vue'
import type { SnippetSeed } from './SnippetSeed'

interface DraftFields {
  readonly name: Ref<string>
  readonly body: Ref<string>
  // Set only for a kept snippet: it decides an update from a creation.
  readonly editingId: Ref<string | null>
  readonly editingTags: Ref<readonly string[]>
  readonly isEditing: ComputedRef<boolean>
  // The library records a version only when the text itself moved; a
  // rename is no new version.
  readonly isContentChanged: ComputedRef<boolean>
  readonly isTouched: ComputedRef<boolean>
  // The body is what makes a snippet; a name left empty has a stand-in.
  readonly hasBody: ComputedRef<boolean>
  fill: (seed: SnippetSeed) => void
}

export function useDraftFields(): DraftFields {
  const name = ref('')
  const body = ref('')
  const editingId = ref<string | null>(null)
  const editingTags = ref<readonly string[]>([])
  const baseline = ref('')
  const baselineName = ref('')
  const isContentChanged = computed(() => body.value !== baseline.value)
  return {
    name,
    body,
    editingId,
    editingTags,
    isEditing: computed(() => editingId.value !== null),
    isContentChanged,
    isTouched: computed(() => isContentChanged.value || name.value !== baselineName.value),
    hasBody: computed(() => body.value.trim() !== ''),
    // The content is the whole body: the preview is cut short, and saving
    // that back would cut the snippet.
    fill: (seed): void => {
      editingId.value = seed.id ?? null
      editingTags.value = seed.tags ?? []
      name.value = seed.name ?? ''
      body.value = seed.content ?? ''
      baseline.value = body.value
      baselineName.value = name.value
    }
  }
}
