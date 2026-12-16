import type { CardSizeState } from './useCardSize'

type KeyHandler = (pressed: KeyboardEvent) => void

export function shelfKey(
  card: Pick<CardSizeState, 'size' | 'showFull'>,
  rowKeys: KeyHandler
): KeyHandler {
  return (pressed) => {
    if (pressed.key !== 'ArrowDown' || card.size.value.kind !== 'bare') {
      rowKeys(pressed)
      return
    }
    pressed.preventDefault()
    card.showFull()
  }
}
