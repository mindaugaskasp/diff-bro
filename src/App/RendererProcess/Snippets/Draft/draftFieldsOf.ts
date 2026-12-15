import { ownTags } from '../../../../Modules/Snippets/renderer'
import type { DraftFields, SnippetEditing } from './SnippetEditing'
import type { useSnippetStore } from '../useSnippetStore'

type Entry = ReturnType<typeof useSnippetStore>['entries'][number]

// A blank draft, or the snippet's own fields: its content arrives later,
// decrypted.
const blankFieldsOf = (editing: SnippetEditing): DraftFields => ({
  name: editing.initialName ?? '',
  content: editing.initialContent ?? '',
  tags: [...(editing.initialTags ?? [])],
  language: editing.initialLanguage ?? 'auto'
})

export function draftFieldsOf(editing: SnippetEditing, existing: Entry | undefined): DraftFields {
  if (!existing) return blankFieldsOf(editing)
  return {
    name: existing.name,
    content: '',
    tags: ownTags(existing),
    language: (existing.language ?? '') || 'auto'
  }
}
