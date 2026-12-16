import type { Ref } from 'vue'
import type { ConvertTool } from './ConvertTool'

interface Parts {
  readonly reload: () => void
  // Even a card that keeps its work was faded by the dismissal before.
  readonly unfade: () => void
  readonly query: Ref<string>
  readonly tools: {
    readonly convertTool: Ref<ConvertTool | null>
    readonly exitConvert: () => void
  }
  readonly compose: {
    readonly isDirty: { readonly ['value']: boolean }
    readonly cancel: () => void
  }
  readonly resets: readonly (() => void)[]
  readonly start: (hasWork: boolean) => void
}

// A summons reads the library again and starts afresh, except where the
// card holds work: a draft mid-sentence or a tool mid-conversion. Two
// presses of the chord is how the launcher is put away and brought back.
export function summons(parts: Parts): () => void {
  const { tools, compose, query } = parts
  return () => {
    parts.reload()
    parts.unfade()
    const hasWork = compose.isDirty.value || tools.convertTool.value !== null
    parts.start(hasWork)
    if (hasWork) return
    query.value = ''
    for (const reset of [...parts.resets, tools.exitConvert, compose.cancel]) reset()
  }
}
