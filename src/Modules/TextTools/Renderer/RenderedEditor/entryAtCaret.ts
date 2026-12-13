import { rangeIn } from './rangeIn'

// The <li> that holds the caret.
export function entryAtCaret(root: Element): Element | null {
  const node = rangeIn(root)?.startContainer
  if (!node) return null
  const from = node instanceof Element ? node : node.parentElement
  return from?.closest('li') ?? null
}
