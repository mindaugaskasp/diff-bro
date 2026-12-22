// The one file that knows where the diagram comparison lives: a Mermaid
// source as a graph, what differs between two graphs, the part of it kept
// in focus, and the one source that draws both revisions. The suite beside
// it is frozen through the conversion; only these bindings move.
import { diagramModel as appModel } from '../../../src/App/RendererProcess/Comparison/diagramModel'
import { diffDiagrams } from '../../../src/Modules/Comparison/Domain/Diagram/diffDiagrams'
import {
  type FocusedDiff,
  focusDiff
} from '../../../src/Modules/Comparison/Domain/Diagram/focusDiff'
import type { Graph } from '../../../src/Modules/Comparison/Domain/Diagram/Graph'
import { unionSource as moduleUnion } from '../../../src/Modules/Comparison/Domain/Diagram/unionSource'
import type { DiagramDiff } from '../../../src/Modules/Comparison/Domain/Diagram/DiagramDiff'
import type { EdgeRow } from '../../../src/Modules/Comparison/Domain/Diagram/EdgeRow'
import type { GraphDiff } from '../../../src/Modules/Comparison/Domain/Diagram/GraphDiff'
import type { GraphEdge } from '../../../src/Modules/Comparison/Domain/Diagram/GraphEdge'
import type { GraphNode } from '../../../src/Modules/Comparison/Domain/Diagram/GraphNode'
import type { GraphStatus } from '../../../src/Modules/Comparison/Domain/Diagram/GraphStatus'
import type { NodeRow } from '../../../src/Modules/Comparison/Domain/Diagram/NodeRow'

export type { EdgeRow, Graph, GraphEdge, GraphNode, NodeRow }
export type Status = GraphStatus

// A Mermaid source as a graph; a fault for what does not parse; null for a
// kind of diagram that has no graph to compare.
export const diagramModel = (text: unknown): Promise<Graph | { error: string } | null> =>
  appModel(text)

export const diagramDiff = (before: Graph | null, after: Graph | null): DiagramDiff =>
  diffDiagrams(before, after)

// What changed with a ring of context, and how many nodes that left out.
export const focusedDiff = (diff: GraphDiff | null, radius?: number): FocusedDiff =>
  radius === undefined ? focusDiff(diff) : focusDiff(diff, radius)

// One Mermaid source that draws both revisions. It is a flowchart whatever
// kind of diagram the two were.
export const unionSource = (diff: GraphDiff | null, _type?: string): string => moduleUnion(diff)
