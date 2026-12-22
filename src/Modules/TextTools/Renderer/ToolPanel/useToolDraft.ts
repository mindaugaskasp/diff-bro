import { type Ref, ref, watch } from 'vue'
import { TOOL_DRAFTS } from './toolDrafts'

const KEPT_CHARS = 262_144

function keep(key: string, text: string): void {
  if (text.length > KEPT_CHARS) TOOL_DRAFTS.delete(key)
  else TOOL_DRAFTS.set(key, text)
}

export function useToolDraft(key: string): Ref<string> {
  const draft = ref(TOOL_DRAFTS.get(key) ?? '')
  watch(draft, (text) => {
    keep(key, text)
  })
  return draft
}
