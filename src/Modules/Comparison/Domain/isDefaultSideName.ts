import { DEFAULT_SIDE_NAME } from './defaultSideName'

// Whether a name is one the app gave and not one someone chose. The tab
// bar falls back to the first line of the pasted text for those.
export function isDefaultSideName(name?: unknown): boolean {
  return name === DEFAULT_SIDE_NAME.left || name === DEFAULT_SIDE_NAME.right
}
