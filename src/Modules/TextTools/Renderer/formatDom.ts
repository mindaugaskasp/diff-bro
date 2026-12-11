import type { FormatOutcome } from './FormatOutcome'
import { nestListItem } from './nestListItem'
import { rangeIn } from './rangeIn'
import { replaceBlock } from './replaceBlock'
import { retagBlock } from './retagBlock'
import { wrapSelection } from './wrapSelection'

type DomEdit = (id: string, root: Element, range: Range) => FormatOutcome

const STEPS: ReadonlyMap<string, 1 | -1> = new Map<string, 1 | -1>([
  ['indent', 1],
  ['outdent', -1]
])

const nest: DomEdit = (id, root) => {
  const step = STEPS.get(id)
  return step === undefined ? 'declined' : nestListItem(root, step)
}

// Each declines an action that is not its own.
const EDITS: readonly DomEdit[] = [nest, wrapSelection, retagBlock, replaceBlock]

// A toolbar action applied to the rendered view, which edits the DOM and not the
// source: an offset into rendered text does not map onto one into markup.
export function formatDom(root: Element | null, id: string): FormatOutcome {
  const range = root && rangeIn(root)
  if (!root || !range) return 'declined'
  const isFormatted = EDITS.some((edit) => edit(id, root, range) === 'formatted')
  return isFormatted ? 'formatted' : 'declined'
}
