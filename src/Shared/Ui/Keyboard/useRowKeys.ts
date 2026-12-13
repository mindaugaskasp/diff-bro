import { isStepBack } from './isStepBack'
import { isCaretAtEnd, isChord, isFieldCopy, isRowCopy } from './rowChords'
import type { RowKeyWiring } from './RowKeyWiring'
import { rowMoves } from './rowMoves'

type Handler = (pressed: KeyboardEvent) => void

// The chords, asked before the keys: a table keyed by the key cannot
// say one.
function chords(wiring: RowKeyWiring): readonly [(pressed: KeyboardEvent) => boolean, Handler][] {
  return [
    [isFieldCopy, (): void => undefined],
    [
      isRowCopy,
      (pressed): void => {
        pressed.preventDefault()
        if (wiring.count() > 0) wiring.onCopy?.(wiring.selected.value)
      }
    ],
    [
      (pressed): boolean => isChord(pressed, 'n'),
      (pressed): void => {
        pressed.preventDefault()
        wiring.onNew?.()
      }
    ]
  ]
}

// The keys of the rows under a search box: the arrows walk them, Enter
// chooses, Escape leaves, and Cmd or Ctrl with C or N copy and create.
export function useRowKeys(wiring: RowKeyWiring): { onKeydown: Handler } {
  const moves = rowMoves(wiring, { isCaretAtEnd, isStepBack })
  const taken = chords(wiring)
  return {
    onKeydown: (pressed): void => {
      const chord = taken.find(([isMatch]) => isMatch(pressed))
      if (chord) chord[1](pressed)
      else moves[pressed.key]?.(pressed)
    }
  }
}
