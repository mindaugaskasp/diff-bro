import type { EdgeRow } from './EdgeRow'
import type { GraphDiff } from './GraphDiff'
export interface FocusedDiff extends GraphDiff {
  // Nodes left out of the picture.
  readonly hiddenCount: number
}

// Each hop reaches out from the nodes as they stood when it began: adding
// to them midway would let one hop run the length of a chain, and a radius
// would mean nothing.
function grownIds(
  ...[changed, edges, radius]: [readonly string[], readonly EdgeRow[], number]
): Set<string> {
  const kept = new Set(changed)
  for (let hop = 0; hop < radius; hop += 1) {
    const reached = edges.flatMap((edge) => [
      ...(kept.has(edge.start) ? [edge.end] : []),
      ...(kept.has(edge.end) ? [edge.start] : [])
    ])
    for (const id of reached) kept.add(id)
  }
  return kept
}

// A diff narrowed to what changed and a ring of context. On a large
// diagram every node is on screen and none is the answer; this keeps the
// change and enough around it to place it, and says how much it left out.
export function focusDiff(diff: GraphDiff | null, radius = 1): FocusedDiff {
  const { nodes = [], edges = [] } = diff ?? {}
  const changed = nodes.filter((node) => node.status !== 'same').map((node) => node.id)
  // Nothing changed: hiding the whole diagram would answer a question no
  // one asked.
  if (changed.length === 0) return { nodes, edges, hiddenCount: 0 }
  const kept = grownIds(changed, edges, radius)
  const shown = nodes.filter((node) => kept.has(node.id))
  const between = edges.filter((edge) => kept.has(edge.start) && kept.has(edge.end))
  return { nodes: shown, edges: between, hiddenCount: nodes.length - shown.length }
}
