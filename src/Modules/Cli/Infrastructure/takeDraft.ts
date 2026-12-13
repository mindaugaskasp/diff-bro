import { readFileSync, statSync } from 'node:fs'
import type { Draft } from '../Domain/Draft/Draft'
import { isDraft } from '../Domain/Draft/isDraft'
import { discardDraft } from './discardDraft'
import { isOwnDraftPath } from './isOwnDraftPath'

// A snippet, not a corpus: a corrupt or hostile file is never read in whole.
const MAX_BYTES = 8 * 1024 * 1024

// The draft a path names, and its file gone whatever it held.
export function takeDraft(path: unknown): Draft | null {
  if (!isOwnDraftPath(path)) return null
  try {
    if (statSync(path).size > MAX_BYTES) return null
    const found: unknown = JSON.parse(readFileSync(path, 'utf8'))
    return isDraft(found) ? found : null
  } catch {
    return null
  } finally {
    discardDraft(path)
  }
}
