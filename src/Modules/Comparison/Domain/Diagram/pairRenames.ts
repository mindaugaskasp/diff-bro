import type { GraphStatus } from './GraphStatus'
import type { NodeRow } from './NodeRow'
// The one node of a status under each label; null where a label picks out
// more than one.
function soleByLabel(nodes: readonly NodeRow[], status: GraphStatus): Map<string, NodeRow | null> {
  const seen = new Map<string, NodeRow | null>()
  for (const node of nodes.filter((row) => row.status === status)) {
    seen.set(node.label, seen.has(node.label) ? null : node)
  }
  return seen
}

// The new id of each renamed node, by the id it had.
function renamedIds(nodes: readonly NodeRow[]): Map<string, string> {
  const added = soleByLabel(nodes, 'added')
  const renamed = new Map<string, string>()
  for (const [label, gone] of soleByLabel(nodes, 'removed')) {
    const arrived = added.get(label)
    if (gone && arrived) renamed.set(gone.id, arrived.id)
  }
  return renamed
}

// A node that went and one that came under the same label are one rename
// and not two changes. Only where the label picks out exactly one of each:
// two nodes called "Task" make the pairing a guess, and a wrong guess
// reads worse than the plain truth.
export function pairRenames(nodes: readonly NodeRow[]): readonly NodeRow[] {
  const renamed = renamedIds(nodes)
  if (renamed.size === 0) return nodes
  const wasIds = new Map([...renamed].map(([was, now]) => [now, was]))
  return nodes
    .filter((node) => !(node.status === 'removed' && renamed.has(node.id)))
    .map((node) => {
      const wasId = node.status === 'added' ? wasIds.get(node.id) : undefined
      return wasId === undefined ? node : { ...node, status: 'renamed', wasId }
    })
}
