import type { GraphNode } from './GraphNode'
import type { GraphStatus } from './GraphStatus'

export interface NodeRow extends GraphNode {
  readonly status: GraphStatus
  // The label it had, where it changed.
  readonly was?: string
  readonly wasParent?: string | null | undefined
  // The id it had, where it was renamed.
  readonly wasId?: string
}
