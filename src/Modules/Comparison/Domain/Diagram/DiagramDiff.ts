import type { GraphDiff } from './GraphDiff'
import type { GraphStatus } from './GraphStatus'

export interface DiagramDiff extends GraphDiff {
  readonly counts: Record<GraphStatus, number>
}
