import type { GraphEdge } from './GraphEdge'
import type { GraphStatus } from './GraphStatus'

export interface EdgeRow extends GraphEdge {
  readonly status: GraphStatus
  readonly was?: string
}
