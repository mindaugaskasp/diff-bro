import { type Ref, computed, reactive, ref } from 'vue'
import { isSameTagSet } from '../../../../Modules/Snippets/renderer'
import type { DraftFields } from './DraftFields'
import type { DraftBaseline } from './DraftBaseline'

// What the draft is measured against. A snippet's content joins it when it
// lands, so an untouched snippet is never dirty.
export function useDraftBaseline(
  initial: DraftFields,
  {
    name,
    content
  }: { readonly name: Readonly<Ref<string>>; readonly content: Readonly<Ref<string>> }
): DraftBaseline {
  const baseline = reactive({
    name: initial.name,
    content: initial.content,
    tags: [...initial.tags]
  })
  const tags = ref([...initial.tags])
  return {
    baseline,
    tags,
    setTags: (next): void => {
      tags.value = next
    },
    isDirty: computed(
      () =>
        name.value !== baseline.name ||
        content.value !== baseline.content ||
        !isSameTagSet(tags.value, baseline.tags)
    )
  }
}
