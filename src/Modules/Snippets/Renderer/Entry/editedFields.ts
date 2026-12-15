import { historyWith } from '../../Domain/History/historyWith'
import { effectiveLanguage } from '../../Domain/Language/effectiveLanguage'
import { promptVars } from '../../Domain/Template/promptVars'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { Version } from '../../Domain/History/Version'
import { cleanName } from './cleanName'
import type { Box } from '../Library/SnippetDesk'
import type { SnippetEdit } from '../Library/SnippetStore'

export interface Edited {
  readonly box: Box
  readonly detected: string
  // The tags after the edit, or undefined when it named none.
  readonly tags: string[] | undefined
  readonly now: number
}

// The superseded box, on the end of the history.
function historyAfter(entry: SnippetEntry, change: SnippetEdit): Version[] {
  const { updatedAt, iv: nonce } = entry
  const box = entry.data
  const isKept = updatedAt !== undefined && nonce !== undefined && box !== undefined
  if (change.isContentChanged !== true || !isKept) return entry.history
  return historyWith({ updatedAt, iv: nonce, ['data']: box, history: entry.history })
}

// What an edit changes of an entry. When it was made stays as it is: that is
// inside the binding.
export function editedFields(
  ...[entry, change, edited]: [SnippetEntry, SnippetEdit, Edited]
): Partial<SnippetEntry> {
  const language =
    change.language === undefined || change.language === '' ? entry.language : change.language
  return {
    history: historyAfter(entry, change),
    name: cleanName(change.name, entry.name),
    detected: edited.detected,
    ...(language === undefined ? {} : { language }),
    vars: promptVars(effectiveLanguage(language, edited.detected), change.content),
    tags: edited.tags ?? entry.tags,
    ['secret']: change.isSecret ?? entry.secret,
    iv: edited.box.iv,
    ['data']: edited.box.data,
    updatedAt: edited.now
  }
}
