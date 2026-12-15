import type { TabSnapshot } from './TabSnapshot'

const isText = (held: unknown): boolean => typeof held === 'string' && held !== ''

// Whether a comparison holds a file or text on either side, in either
// mode: one switched to pasting still holds its files.
export function hasContent(snapshot: TabSnapshot | null | undefined): boolean {
  if (!snapshot) return false
  const sides = [snapshot.left, snapshot.right, snapshot.pasteLeftFile, snapshot.pasteRightFile]
  return sides.some(Boolean) || isText(snapshot.pasteLeft) || isText(snapshot.pasteRight)
}
