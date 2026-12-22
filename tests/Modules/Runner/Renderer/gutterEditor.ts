import type { GutterEditor } from '../../../../src/Modules/Runner/Renderer/GutterEditor'
import type { Hover } from '../../../../src/Modules/Runner/Renderer/Hover'
type Box = { top: number; left: number } | null

export interface FakeEditor extends GutterEditor {
  readonly hover: (lineNumber: number) => void
  readonly leaveMouse: () => void
  readonly scroll: () => void
  // Listeners still held.
  readonly heldCount: () => number
}

function listeners<TEvent>(): {
  readonly listen: (listener: (event: TEvent) => void) => { dispose(): void }
  readonly raise: (event: TEvent) => void
  readonly held: Set<(event: TEvent) => void>
} {
  const held = new Set<(event: TEvent) => void>()
  return {
    held,
    listen: (listener): { dispose(): void } => {
      held.add(listener)
      return {
        dispose: (): void => {
          held.delete(listener)
        }
      }
    },
    raise: (event): void => {
      for (const listener of held) listener(event)
    }
  }
}

// Monaco's editor, by what the gutter asks of it: 20px lines, scrolled 10px.
export function gutterEditor(box: Box = { top: 100, left: 5 }): FakeEditor {
  const moves = listeners<Hover>()
  const leaves = listeners<unknown>()
  const scrolls = listeners<unknown>()
  return {
    onMouseMove: moves.listen,
    onMouseLeave: leaves.listen,
    onDidScrollChange: scrolls.listen,
    ['getDomNode']: () => (box === null ? null : { ['getBoundingClientRect']: () => box }),
    ['getLayoutInfo']: () => ({ lineNumbersLeft: 8, lineNumbersWidth: 30 }),
    ['getTopForLineNumber']: (line) => (line - 1) * 20,
    ['getScrollTop']: () => 10,
    ['getOption']: () => 20,
    hover: (lineNumber): void => {
      moves.raise({ target: { position: { lineNumber } } })
    },
    leaveMouse: (): void => {
      leaves.raise(null)
    },
    scroll: (): void => {
      scrolls.raise(null)
    },
    heldCount: () => moves.held.size + leaves.held.size + scrolls.held.size
  }
}
