import type { GraphEdge } from './GraphEdge'
import type { GraphNode } from './GraphNode'
// A diagram as what it connects, so two can be compared as structure.
export interface Graph {
  readonly type?: string
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
}
