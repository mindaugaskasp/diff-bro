import type { RowKeyWiring } from './RowKeyWiring'

type Handler = (pressed: KeyboardEvent) => void

const isAnyRow = (): boolean => true
const isUntaken = (): boolean => false

function step(wiring: RowKeyWiring, delta: number): Handler {
  const isSelectable = wiring.isSelectable ?? isAnyRow
  const isInRows = (row: number): boolean => row >= 0 && row < wiring.count()
  return (pressed) => {
    pressed.preventDefault()
    let next = wiring.selected.value + delta
    while (isInRows(next) && !isSelectable(next)) next += delta
    if (isInRows(next)) Object.assign(wiring.selected, { value: next })
  }
}

function enter(wiring: RowKeyWiring): Handler {
  return (pressed) => {
    pressed.preventDefault()
    if (wiring.count() === 0) return
    const row = wiring.selected.value
    if (pressed.metaKey || pressed.ctrlKey) wiring.onOpen?.(row)
    else wiring.onChoose(row)
  }
}

// What each key does that is no chord.
export function rowMoves(
  wiring: RowKeyWiring,
  turns: {
    readonly isCaretAtEnd: (pressed: KeyboardEvent) => boolean
    readonly isStepBack: (pressed: KeyboardEvent) => boolean
  }
): Readonly<Record<string, Handler>> {
  const hasExpanded = wiring.hasExpanded ?? isUntaken
  const hasCollapsed = wiring.hasCollapsed ?? isUntaken
  return {
    ['ArrowDown']: step(wiring, 1),
    ['ArrowUp']: step(wiring, -1),
    ['ArrowRight']: (pressed): void => {
      if (turns.isCaretAtEnd(pressed) && hasExpanded()) pressed.preventDefault()
    },
    ['ArrowLeft']: (pressed): void => {
      if (turns.isStepBack(pressed) && hasCollapsed()) pressed.preventDefault()
    },
    ['Enter']: enter(wiring),
    ['Escape']: (pressed): void => {
      pressed.preventDefault()
      wiring.onDismiss()
    }
  }
}
