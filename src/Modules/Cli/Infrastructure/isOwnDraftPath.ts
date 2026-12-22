import { tmpdir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import { DRAFT_FILE_NAME } from './draftFileName'
import { DRAFT_PREFIX } from './draftPrefix'

// A draft's path arrives from another process, and its folder is removed with
// it: only a staging folder directly inside the temp directory is ever taken.
export function isOwnDraftPath(path: unknown): path is string {
  if (typeof path !== 'string') return false
  const folder = dirname(resolve(path))
  if (basename(path) !== DRAFT_FILE_NAME || !basename(folder).startsWith(DRAFT_PREFIX)) return false
  return dirname(folder) === resolve(tmpdir())
}
