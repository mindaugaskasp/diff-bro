import { createTab } from './createTab'
import type { DiffTab } from './DiffTab'
import type { SnippetDraft } from './SnippetDraft'

interface SnippetSeed {
  readonly snippetId: string | null | undefined
  readonly title?: string | undefined
  readonly initial?: SnippetDraft | null | undefined
}

// A snippet open in the main area. It carries a blank comparison, so the
// comparison's store still has a document, and it is called by the
// snippet's name and never by what the snippet holds.
export function createSnippetTab(seed: SnippetSeed): DiffTab {
  return {
    ...createTab(),
    kind: 'snippet',
    title: seed.title ?? '',
    diffSaved: true,
    dirty: false,
    snippet: { id: seed.snippetId ?? null, initial: seed.initial ?? null }
  }
}
