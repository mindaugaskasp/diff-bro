// The one file that knows where the diagram comparison lives: a Mermaid
// source as a graph, what differs between two graphs, the part of it kept
// in focus, and the one source that draws both revisions. The suite beside
// it is frozen through the conversion; only these bindings move.
import { diffDiagrams } from '../../../src/renderer/src/utils/diagramDiff.js'
import { focusDiff } from '../../../src/renderer/src/utils/diagramFocus.js'
import { modelFrom } from '../../../src/renderer/src/utils/diagramModel.js'
import { unionSource as legacyUnion } from '../../../src/renderer/src/utils/diagramUnion.js'

type Loose = (...given: readonly unknown[]) => unknown

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

export interface GraphNode {
  readonly id: string
  readonly label: string
  readonly shape?: string | null
  readonly isGroup?: boolean
  readonly parentId?: string | null
}

export interface GraphEdge {
  readonly start: string
  readonly end: string
  readonly label: string
}

export interface Graph {
  readonly type?: string
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
}

export type Status = 'same' | 'added' | 'removed' | 'changed' | 'renamed'

export interface NodeRow extends GraphNode {
  readonly status: Status
  // The label it had, where it changed.
  readonly was?: string
  readonly wasParent?: string | null
  // The id it had, where it was renamed.
  readonly wasId?: string
}

export interface EdgeRow extends GraphEdge {
  readonly status: Status
  readonly was?: string
}

export interface GraphDiff {
  readonly nodes: readonly NodeRow[]
  readonly edges: readonly EdgeRow[]
}

// A Mermaid source as a graph; a fault for what does not parse; null for a
// kind of diagram that has no graph to compare.
export function diagramModel(text: unknown): Promise<Graph | { error: string } | null> {
  return run(modelFrom, text)
}

export function diagramDiff(
  before: Graph | null,
  after: Graph | null
): GraphDiff & { counts: Record<Status, number> } {
  return run(diffDiagrams, before, after)
}

// What changed with a ring of context, and how many nodes that left out.
export function focusedDiff(
  diff: GraphDiff | null,
  radius?: number
): GraphDiff & { hiddenCount: number } {
  const told: GraphDiff & { hidden: number } =
    radius === undefined ? run(focusDiff, diff) : run(focusDiff, diff, radius)
  return { nodes: told.nodes, edges: told.edges, hiddenCount: told.hidden }
}

// One Mermaid source that draws both revisions.
export const unionSource = (diff: GraphDiff | null, type?: string): string =>
  run(legacyUnion, diff, type)
