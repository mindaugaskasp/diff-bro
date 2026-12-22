import { bareDiagramId } from '../Diagram/bareDiagramId'
import type { EdgeRow } from '../Diagram/EdgeRow'
import type { GraphDiff } from '../Diagram/GraphDiff'
import type { GraphStatus } from '../Diagram/GraphStatus'
import type { NodeRow } from '../Diagram/NodeRow'

export interface DiagramChange {
  readonly key: string
  // Matches the id Mermaid drew it under, whatever the drawing prefixed it with.
  readonly drawnAs: RegExp
}

const isChanged = (row: { readonly status: GraphStatus }): boolean => row.status !== 'same'

const nodeChange = (node: NodeRow): DiagramChange => ({
  key: `node ${node.id}`,
  drawnAs: new RegExp(`(^|-)flowchart-${bareDiagramId(node.id)}-\\d+$`, 'u')
})

function edgeChange(edge: EdgeRow): DiagramChange {
  const [start, end] = [bareDiagramId(edge.start), bareDiagramId(edge.end)]
  return {
    key: `edge ${edge.start}\0${edge.end}`,
    drawnAs: new RegExp(`(^|-)L_${start}_${end}_\\d+$`, 'u')
  }
}

// What changed in a picture: its nodes as written, then its edges.
export function diagramChanges(diff: GraphDiff | null): DiagramChange[] {
  const { nodes = [], edges = [] } = diff ?? {}
  return [...nodes.filter(isChanged).map(nodeChange), ...edges.filter(isChanged).map(edgeChange)]
}
