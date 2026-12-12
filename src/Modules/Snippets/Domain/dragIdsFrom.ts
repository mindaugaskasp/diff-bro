import type { DragSource } from './DragPayload'
import { SNIPPET_DRAG_TYPE } from './snippetDragType'

// A comparison has two sides, and an id is a uuid. Both caps are there so a
// crafted drag cannot make the app open an unbounded list of anything.
const MAX_IDS = 2
const MAX_ID_CHARS = 200

function parsedIds(text: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(text)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const isId = (id: unknown): id is string =>
  typeof id === 'string' && id.length > 0 && id.length <= MAX_ID_CHARS

// The ids a drag carries. Only ids travel and never content, so this answers
// nothing the store cannot vouch for. One reader for every flavour: the caps
// and the shape checks are the hardening.
export function dragIdsFrom(
  transfer: DragSource | null | undefined,
  flavour = SNIPPET_DRAG_TYPE
): string[] {
  if (!transfer || !Array.from(transfer.types).includes(flavour)) return []
  return parsedIds(transfer.getData(flavour)).filter(isId).slice(0, MAX_IDS)
}
