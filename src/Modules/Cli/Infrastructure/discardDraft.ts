import { dirname } from 'node:path'
import { isOwnDraftPath } from './isOwnDraftPath'
import { removeQuietly } from './removeQuietly'

// For a hand-off that never happened, so plaintext does not linger.
export function discardDraft(path: unknown): void {
  if (isOwnDraftPath(path)) removeQuietly(dirname(path))
}
