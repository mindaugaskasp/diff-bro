import { MAX_TAG_DEPTH } from './maxTagDepth'
import { tagPath } from './tagPath'

export function isTagTooDeep(tag: string): boolean {
  return tagPath(tag).length > MAX_TAG_DEPTH
}
