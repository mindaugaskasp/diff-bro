import { NEW_ROW_ORDER } from '../../../../Shared/Ui/Row/newRowOrder'
import { effectiveLanguage } from '../../Domain/Language/effectiveLanguage'
import { promptVars } from '../../Domain/Template/promptVars'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import { cleanName } from './cleanName'
import type { Box } from '../Library/SnippetDesk'
import type { NewSnippet } from '../Library/SnippetStore'

export interface Sealed {
  // What the box is bound to, which never changes.
  readonly bound: { readonly id: string; readonly aadSalt: string; readonly createdAt: number }
  readonly box: Box
  readonly detected: string
  readonly tags: string[]
}

// A snippet as it is first kept: below every placed entry, so anything the
// reader has not arranged leads its group.
export function newEntry(draft: NewSnippet, sealed: Sealed): SnippetEntry {
  const { bound, box, detected, tags } = sealed
  const language = draft.language === undefined || draft.language === '' ? 'auto' : draft.language
  return {
    ...bound,
    binding: 2,
    name: cleanName(draft.name),
    updatedAt: bound.createdAt,
    language,
    detected,
    vars: promptVars(effectiveLanguage(language, detected), draft.content),
    ['favorite']: false,
    order: NEW_ROW_ORDER,
    ['secret']: draft.isSecret === true,
    tags,
    iv: box.iv,
    ['data']: box.data,
    history: []
  }
}
