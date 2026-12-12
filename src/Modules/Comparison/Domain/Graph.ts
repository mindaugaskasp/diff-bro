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

// A diagram as what it connects, so two can be compared as structure.
export interface Graph {
  readonly type?: string
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
}

export type GraphStatus = 'same' | 'added' | 'removed' | 'changed' | 'renamed'

export interface NodeRow extends GraphNode {
  readonly status: GraphStatus
  // The label it had, where it changed.
  readonly was?: string
  readonly wasParent?: string | null | undefined
  // The id it had, where it was renamed.
  readonly wasId?: string
}

export interface EdgeRow extends GraphEdge {
  readonly status: GraphStatus
  readonly was?: string
}

export interface GraphDiff {
  readonly nodes: readonly NodeRow[]
  readonly edges: readonly EdgeRow[]
}
