import { DEFAULT_SIDE_NAME } from './defaultSideName'
import { MAX_SIDE_NAME } from './maxSideName'

function textOf(name: unknown): string {
  if (typeof name === 'string') return name
  return typeof name === 'number' ? name.toString() : ''
}

// The name kept for a pasted side: the one it was given, on one line and
// capped, or the placeholder of its side. A name given here travels with
// the snapshot, so it outlives a save, a tab switch and a reopen.
export function sideName(side: unknown, name?: unknown): string {
  const given = textOf(name).replaceAll(/\s+/gu, ' ').trim().slice(0, MAX_SIDE_NAME)
  if (given !== '') return given
  return side === 'right' ? DEFAULT_SIDE_NAME.right : DEFAULT_SIDE_NAME.left
}
