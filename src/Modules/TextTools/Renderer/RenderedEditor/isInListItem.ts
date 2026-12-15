import { entryAtCaret } from './entryAtCaret'

// What Tab has to ask before taking the key away from a dialog's focus order.
export function isInListItem(root: Element | null): boolean {
  return root !== null && entryAtCaret(root) !== null
}
