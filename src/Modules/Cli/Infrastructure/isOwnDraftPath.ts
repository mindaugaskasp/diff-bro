import { dirname } from 'node:path'
import { fileNameOf } from '../../../Shared/Kernel/fileNameOf'
import { DRAFT_FILE_NAME } from './draftFileName'
import { DRAFT_PREFIX } from './draftPrefix'

// A draft's path arrives from another process: only this app's own staging
// shape is ever opened or removed.
export function isOwnDraftPath(path: unknown): path is string {
  if (typeof path !== 'string' || !path.endsWith(DRAFT_FILE_NAME)) return false
  return fileNameOf(dirname(path)).startsWith(DRAFT_PREFIX)
}
