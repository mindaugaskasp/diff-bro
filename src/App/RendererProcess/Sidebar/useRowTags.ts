import { type ComputedRef, computed } from 'vue'
import { useSettingsStore } from '../Settings/useSettingsStore'

// The tag words a sidebar row shows beside its name. Off hides the words
// and nothing else: the sections and the search still find by tag.
export function useRowTags(tags: () => string[]): {
  showing: ComputedRef<boolean>
  shown: ComputedRef<string[]>
} {
  const settings = useSettingsStore()
  const showing = computed(() => settings.showRowTags)
  return { showing, shown: computed(() => (showing.value ? tags() : [])) }
}
