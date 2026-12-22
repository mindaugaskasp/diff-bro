import { firstLineOf } from './firstLineOf'
import type { TabSnapshot } from '../Tab/TabSnapshot'
import { UNTITLED } from './untitled'
import type { TabSide } from '../Tab/TabSide'

const PASTED_TEXT = 'Pasted text'

// Both pasted sides carry the same placeholder, so every such tab read
// alike. The first line pasted is what a reader knows it by.
const PASTED_PLACEHOLDER = /^(?:Left|Right) \(pasted\)$/u

const nameOf = (side: TabSide | null | undefined): string =>
  typeof side?.name === 'string' ? side.name : ''

const hasPath = (side: TabSide | null | undefined): boolean =>
  typeof side?.path === 'string' && side.path !== ''

const isPasted = (side: TabSide | null | undefined): boolean =>
  !hasPath(side) && PASTED_PLACEHOLDER.test(nameOf(side))

const firstNamed = (...names: string[]): string => names.find((name) => name !== '') ?? ''

function hasTypedText(held: TabSnapshot): boolean {
  const typed = [held.pasteLeft, held.pasteRight]
  return held.mode === 'paste' && typed.some((text) => typeof text === 'string' && text !== '')
}

function pastedTitle(held: TabSnapshot): string {
  return firstNamed(firstLineOf(held.left?.content), firstLineOf(held.right?.content), PASTED_TEXT)
}

// What a tab is called, by the comparison it holds: both sides, the one
// side it has, or what it is where it has no name to go by.
export function tabTitle(snapshot: TabSnapshot | null | undefined): string {
  const held = snapshot ?? {}
  if (isPasted(held.left) && isPasted(held.right)) return pastedTitle(held)
  const sides = [
    firstNamed(nameOf(held.left), nameOf(held.pasteLeftFile)),
    firstNamed(nameOf(held.right), nameOf(held.pasteRightFile))
  ].filter((name) => name !== '')
  if (sides.length > 0) return sides.join(' ↔ ')
  return hasTypedText(held) ? PASTED_TEXT : UNTITLED
}
