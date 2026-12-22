import { classifiedRows } from './classifiedRows'
import type { Graph } from './Graph'
import { pairRenames } from './pairRenames'
import type { EdgeRow } from './EdgeRow'
import type { GraphEdge } from './GraphEdge'
import type { GraphNode } from './GraphNode'
import type { NodeRow } from './NodeRow'
import type { DiagramDiff } from './DiagramDiff'

// Keyed on the id a node is written with, never on the one Mermaid draws
// it under: that one advances with every parse.
const nodeKey = (node: GraphNode): string => node.id
const edgeKey = (edge: GraphEdge): string => `${edge.start}\0${edge.end}`

type NodeChange = Pick<NodeRow, 'was' | 'wasParent'>

// What makes a node the same node saying something else, and not an
// untouched one: its label, or the group it sits in.
function nodeChange(was: GraphNode, now: GraphNode): NodeChange | null {
  if (was.label !== now.label) return { was: was.label }
  const isMoved = (was.parentId ?? null) !== (now.parentId ?? null)
  return isMoved ? { was: was.label, wasParent: was.parentId } : null
}

const edgeChange = (was: GraphEdge, now: GraphEdge): Pick<EdgeRow, 'was'> | null =>
  was.label === now.label ? null : { was: was.label }

const nodesOf = (graph: Graph | null): readonly GraphNode[] => graph?.nodes ?? []
const edgesOf = (graph: Graph | null): readonly GraphEdge[] => graph?.edges ?? []

// Two parsed diagrams compared as graphs.
export function diffDiagrams(before: Graph | null, after: Graph | null): DiagramDiff {
  const nodeSides = { before: nodesOf(before), after: nodesOf(after) }
  const edgeSides = { before: edgesOf(before), after: edgesOf(after) }
  const nodes = pairRenames(classifiedRows(nodeSides, nodeKey, nodeChange))
  const edges: EdgeRow[] = classifiedRows(edgeSides, edgeKey, edgeChange)
  const counts = { added: 0, removed: 0, changed: 0, renamed: 0, same: 0 }
  for (const row of [...nodes, ...edges]) counts[row.status] += 1
  return { nodes, edges, counts }
}
