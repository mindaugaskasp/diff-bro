import { type Ref, ref, watch } from 'vue'
import { TOOL_DRAFTS } from './toolDrafts'

export function useToolDraft(key: string): Ref<string> {
  const draft = ref(TOOL_DRAFTS.get(key) ?? '')
  watch(draft, (text) => TOOL_DRAFTS.set(key, text))
  return draft
}
