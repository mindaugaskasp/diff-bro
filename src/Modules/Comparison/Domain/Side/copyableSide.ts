import { type ComparedState, comparedSides } from './comparedSides'

// The side to copy, or null where there is nothing to put on the
// clipboard. The control that offers a copy and the copy itself both ask
// here, so a button never stands over a side that copies nothing.
export function copyableSide(
  compared: ComparedState,
  side: 'left' | 'right'
): { name: string; content: string } | null {
  const [left, right] = comparedSides(compared)
  const { name, content } = side === 'right' ? right : left
  return typeof content === 'string' && content !== '' ? { name, content } : null
}
